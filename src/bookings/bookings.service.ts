import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { InjectConnection, InjectModel } from '@nestjs/mongoose'
import { ClientSession, Connection, Model } from 'mongoose'
import { City, CityDocument } from '../cities/city.schema'
import {
	OneWayFee,
	OneWayFeeDocument,
} from '../one-way-fees/one-way-fee.schema'
import {
	PromoCode,
	PromoCodeDocument,
	PromoCodeType,
} from '../promo-codes/promo-code.schema'
import { User, UserDocument } from '../users/user.schema'
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema'
import { Booking, BookingDocument, BookingStatus } from './booking.schema'
import { CreateBookingDto } from './dto/create-booking.dto'
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto'

const MS_PER_HOUR = 60 * 60 * 1000
const MS_PER_DAY = 24 * MS_PER_HOUR
const TURNAROUND_BUFFER_HOURS = 48
const MAX_ACTIVE_BOOKINGS = 5
const MAX_BOOKING_DURATION_DAYS = Number(
	process.env.MAX_BOOKING_DURATION_DAYS ?? 90,
)

const BLOCKING_STATUSES = [
	BookingStatus.PENDING,
	BookingStatus.CONFIRMED,
	BookingStatus.ACTIVE,
]

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
	[BookingStatus.PENDING]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
	[BookingStatus.CONFIRMED]: [BookingStatus.ACTIVE, BookingStatus.CANCELLED],
	[BookingStatus.ACTIVE]: [BookingStatus.COMPLETED],
	[BookingStatus.COMPLETED]: [],
	[BookingStatus.CANCELLED]: [],
}

interface BookingQuoteInput {
	vehicleId: string
	startDate: string
	endDate: string
	returnCity?: string
	promoCode?: string
}

interface BookingCalculationInput {
	vehicleId: string
	startDate: string
	endDate: string
	pickupCity?: string
	returnCity?: string
	promoCode?: string
	enforceStrictAvailability?: boolean
}

@Injectable()
export class BookingsService {
	constructor(
		@InjectConnection() private readonly connection: Connection,
		@InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
		@InjectModel(Vehicle.name) private vehicleModel: Model<VehicleDocument>,
		@InjectModel(User.name) private userModel: Model<UserDocument>,
		@InjectModel(City.name) private cityModel: Model<CityDocument>,
		@InjectModel(OneWayFee.name)
		private oneWayFeeModel: Model<OneWayFeeDocument>,
		@InjectModel(PromoCode.name)
		private promoCodeModel: Model<PromoCodeDocument>,
	) {}

	private normalizeStartDate(dateString: string): Date {
		const date = new Date(dateString)
		if (isNaN(date.getTime())) {
			throw new BadRequestException(`Invalid date format: ${dateString}`)
		}
		date.setUTCHours(0, 0, 0, 0)
		return date
	}

	private normalizeEndDate(dateString: string): Date {
		const date = new Date(dateString)
		if (isNaN(date.getTime())) {
			throw new BadRequestException(`Invalid date format: ${dateString}`)
		}
		date.setUTCDate(date.getUTCDate() + 1)
		date.setUTCHours(0, 0, 0, 0)
		return date
	}

	private async resolveExpectedPickupCity(
		vehicle: VehicleDocument,
		start: Date,
		session: ClientSession,
	): Promise<string> {
		const previousBooking = await this.bookingModel
			.findOne({
				vehicle: vehicle._id as any,
				status: { $in: BLOCKING_STATUSES },
				endDate: { $lte: start },
			})
			.sort({ endDate: -1 })
			.session(session)
			.lean()

		if (!previousBooking) {
			return String(vehicle.city)
		}

		const gapHours =
			(start.getTime() - new Date(previousBooking.endDate).getTime()) /
			MS_PER_HOUR
		if (gapHours >= TURNAROUND_BUFFER_HOURS) {
			return String(vehicle.city)
		}

		return String(previousBooking.returnCity)
	}

	private assertVehicleBookable(
		vehicle: VehicleDocument | null,
	): asserts vehicle is VehicleDocument {
		if (!vehicle || vehicle.isDeleted || !vehicle.isAvailable) {
			throw new BadRequestException(
				'This vehicle is no longer available for booking',
			)
		}
	}

	private async validateAndCalculateBooking(
		input: BookingCalculationInput,
		session: ClientSession,
	) {
		const start = this.normalizeStartDate(input.startDate)
		const end = this.normalizeEndDate(input.endDate)
		const today = new Date()
		today.setUTCHours(0, 0, 0, 0)

		if (start < today) {
			throw new BadRequestException('Start date cannot be in the past')
		}

		if (start >= end) {
			throw new BadRequestException(
				'End date must be on or after the start date',
			)
		}

		const rentalDays = Math.round(
			(end.getTime() - start.getTime()) / MS_PER_DAY,
		)

		if (rentalDays > MAX_BOOKING_DURATION_DAYS) {
			throw new BadRequestException(
				`Booking duration cannot exceed ${MAX_BOOKING_DURATION_DAYS} days`,
			)
		}

		const vehicle = await this.vehicleModel.findOneAndUpdate(
			{ _id: input.vehicleId as any, isDeleted: false, isAvailable: true },
			{ $inc: { __v: 0 } },
			{ session, returnDocument: 'after' },
		)

		this.assertVehicleBookable(vehicle)

		if (!vehicle || !vehicle.isAvailable) {
			throw new NotFoundException('Vehicle not found or unavailable for rental')
		}

		const expectedPickupCityId = await this.resolveExpectedPickupCity(
			vehicle,
			start,
			session,
		)

		if (input.pickupCity && input.pickupCity !== expectedPickupCityId) {
			throw new BadRequestException(
				'Pickup city must match the vehicle location on the start date',
			)
		}

		const selectedReturnCityId = input.returnCity || expectedPickupCityId

		const [pickupCity, returnCity, overlappingBooking, nextBooking] =
			await Promise.all([
				this.cityModel.findById(expectedPickupCityId).session(session).lean(),
				this.cityModel.findById(selectedReturnCityId).session(session).lean(),
				this.bookingModel
					.findOne({
						vehicle: input.vehicleId as any,
						status: { $in: BLOCKING_STATUSES },
						startDate: { $lt: end },
						endDate: { $gt: start },
					})
					.session(session)
					.lean(),
				this.bookingModel
					.findOne({
						vehicle: input.vehicleId as any,
						status: { $in: BLOCKING_STATUSES },
						startDate: { $gte: end },
					})
					.sort({ startDate: 1 })
					.session(session)
					.lean(),
			])

		if (!returnCity) {
			throw new NotFoundException('Return city not found')
		}

		const isOneWay = selectedReturnCityId !== expectedPickupCityId
		const routeFee = isOneWay
			? await this.oneWayFeeModel
					.findOne({
						originCity: expectedPickupCityId as any,
						destinationCity: selectedReturnCityId as any,
					})
					.session(session)
					.lean()
			: null

		const hoursUntilNextBooking = nextBooking
			? (new Date(nextBooking.startDate).getTime() - end.getTime()) /
				MS_PER_HOUR
			: Infinity

		const isReturnCityLocked =
			Boolean(nextBooking) && hoursUntilNextBooking < TURNAROUND_BUFFER_HOURS

		const effectiveReturnCityId = isReturnCityLocked
			? String(nextBooking!.pickupCity)
			: input.returnCity || expectedPickupCityId

		let validationError: string | null = null

		if (overlappingBooking) {
			validationError =
				'Vehicle is already booked for one or more dates in the selected range.'
		} else if (
			isReturnCityLocked &&
			String(nextBooking!.pickupCity) !== selectedReturnCityId
		) {
			validationError = `Return city is locked because the next booking starts within ${TURNAROUND_BUFFER_HOURS} hours.`
		} else if (isOneWay && !routeFee) {
			validationError = 'No one-way fee is configured for this route.'
		}

		let promoCodeDoc: PromoCodeDocument | null = null
		let discountAmount = 0

		if (input.promoCode) {
			promoCodeDoc = await this.promoCodeModel
				.findOne({ code: input.promoCode.toUpperCase() })
				.session(session)

			if (!promoCodeDoc) {
				throw new BadRequestException('Invalid promo code')
			}

			const now = new Date()
			if (now < promoCodeDoc.startDate || now > promoCodeDoc.endDate) {
				throw new BadRequestException('Promo code is expired or not active yet')
			}

			if (
				promoCodeDoc.usageLimit > 0 &&
				promoCodeDoc.usageCount >= promoCodeDoc.usageLimit
			) {
				throw new BadRequestException('Promo code usage limit has been reached')
			}

			if (
				promoCodeDoc.type === PromoCodeType.PER_VEHICLE &&
				String(promoCodeDoc.vehicle) !== String(vehicle._id)
			) {
				throw new BadRequestException(
					'This promo code is not valid for this vehicle',
				)
			}
		}

		if (input.enforceStrictAvailability && validationError) {
			throw new BadRequestException(validationError)
		}

		const pricePerDay = Number(vehicle.pricePerDay ?? 0)
		const rentalSubtotal = Number((pricePerDay * rentalDays).toFixed(2))

		if (promoCodeDoc) {
			discountAmount = Number(
				((rentalSubtotal * promoCodeDoc.discountPercentage) / 100).toFixed(2),
			)
		}

		const oneWayFee = routeFee?.fee ?? 0
		const totalPrice = Number(
			(rentalSubtotal - discountAmount + oneWayFee).toFixed(2),
		)

		return {
			start,
			end,
			vehicle,
			available: !validationError,
			pickupCity: expectedPickupCityId,
			pickupCityName: pickupCity?.name ?? 'Vehicle Location',
			returnCity: effectiveReturnCityId,
			returnCityName: returnCity.name ?? '',
			isReturnCityLocked,
			rentalDays,
			pricePerDay,
			rentalSubtotal,
			isOneWay,
			oneWayFee,
			promoCodeId: promoCodeDoc?._id,
			discountAmount,
			totalPrice,
			error: validationError,
		}
	}

	async getBookingQuote(input: BookingQuoteInput) {
		const session = await this.connection.startSession()
		try {
			let quote: any
			await session.withTransaction(
				async () => {
					const calculated = await this.validateAndCalculateBooking(
						{
							...input,
							enforceStrictAvailability: false,
						},
						session,
					)

					quote = {
						available: calculated.available,
						pickupCity: calculated.pickupCity,
						pickupCityName: calculated.pickupCityName,
						returnCity: calculated.returnCity,
						returnCityName: calculated.returnCityName,
						isReturnCityLocked: calculated.isReturnCityLocked,
						rentalDays: calculated.rentalDays,
						pricePerDay: calculated.pricePerDay,
						rentalSubtotal: calculated.rentalSubtotal,
						isOneWay: calculated.isOneWay,
						oneWayFee: calculated.oneWayFee,
						discountAmount: calculated.discountAmount,
						totalPrice: calculated.totalPrice,
						error: calculated.error,
					}
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)
			return quote
		} finally {
			await session.endSession()
		}
	}

	async create(
		createBookingDto: CreateBookingDto & { promoCode?: string },
		userId: string,
	): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let createdBooking!: Booking

			await session.withTransaction(
				async () => {
					const user = await this.userModel.findById(userId).session(session)
					if (!user) {
						throw new NotFoundException('User not found')
					}

					const activeBookingsCount = await this.bookingModel
						.countDocuments({
							user: userId,
							status: { $in: BLOCKING_STATUSES },
						})
						.session(session)

					if (activeBookingsCount >= MAX_ACTIVE_BOOKINGS) {
						throw new BadRequestException(
							`You cannot have more than ${MAX_ACTIVE_BOOKINGS} active or pending bookings at the same time.`,
						)
					}

					const calculated = await this.validateAndCalculateBooking(
						{
							vehicleId: createBookingDto.vehicleId,
							startDate: createBookingDto.startDate,
							endDate: createBookingDto.endDate,
							pickupCity: createBookingDto.pickupCity,
							returnCity: createBookingDto.returnCity,
							promoCode: createBookingDto.promoCode,
							enforceStrictAvailability: true,
						},
						session,
					)

					if (calculated.promoCodeId) {
						await this.promoCodeModel.updateOne(
							{ _id: calculated.promoCodeId },
							{ $inc: { usageCount: 1 } },
							{ session },
						)
					}

					const newBooking = new this.bookingModel({
						user: userId,
						vehicle: createBookingDto.vehicleId,
						startDate: calculated.start,
						endDate: calculated.end,
						pickupCity: calculated.pickupCity,
						returnCity: calculated.returnCity,
						totalPrice: calculated.totalPrice,
						oneWayFee: calculated.oneWayFee,
						promoCode: calculated.promoCodeId,
						discountAmount: calculated.discountAmount,
						phoneNumber: createBookingDto.phoneNumber,
						status: BookingStatus.PENDING,
					})

					createdBooking = await newBooking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return createdBooking
		} finally {
			await session.endSession()
		}
	}

	async getBookingById(
		id: string,
		userId: string,
		role: string,
	): Promise<Booking> {
		const booking = await this.bookingModel
			.findById(id)
			.populate({
				path: 'vehicle',
				populate: [{ path: 'brand' }, { path: 'model' }, { path: 'category' }],
			})
			.populate('pickupCity')
			.populate('returnCity')
			.populate('promoCode')
			.exec()

		if (!booking) {
			throw new NotFoundException(`Booking with ID ${id} not found`)
		}

		const isStaff = ['ADMIN', 'FLEET_ADMIN', 'SYSADMIN', 'OWNER'].includes(role)
		if (!isStaff && String(booking.user) !== String(userId)) {
			throw new ForbiddenException('You can only view your own bookings')
		}

		return booking
	}

	async confirmPayment(id: string, userId: string): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let confirmedBooking!: Booking

			await session.withTransaction(
				async () => {
					const booking = await this.bookingModel.findById(id).session(session)
					if (!booking) {
						throw new NotFoundException(`Booking with ID ${id} not found`)
					}

					if (String(booking.user) !== String(userId)) {
						throw new ForbiddenException(
							'You can only pay for your own bookings',
						)
					}

					if (booking.status === BookingStatus.CONFIRMED) {
						confirmedBooking = booking
						return
					}

					if (booking.status !== BookingStatus.PENDING) {
						throw new BadRequestException(
							`Cannot complete payment for a booking with status ${booking.status}`,
						)
					}

					const vehicle = await this.vehicleModel
						.findById(booking.vehicle)
						.session(session)
					this.assertVehicleBookable(vehicle)

					booking.status = BookingStatus.CONFIRMED
					confirmedBooking = await booking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return confirmedBooking
		} finally {
			await session.endSession()
		}
	}

	async getUserBookings(userId: string): Promise<Booking[]> {
		return this.bookingModel
			.find({ user: userId as any })
			.populate({
				path: 'vehicle',
				populate: [{ path: 'brand' }, { path: 'model' }, { path: 'category' }],
			})
			.populate('pickupCity')
			.populate('returnCity')
			.populate('promoCode')
			.sort({ createdAt: -1 })
			.exec()
	}

	async getAllBookings(): Promise<Booking[]> {
		return this.bookingModel
			.find()
			.populate('user', 'name email phoneNumber')
			.populate({
				path: 'vehicle',
				populate: [{ path: 'brand' }, { path: 'model' }, { path: 'category' }],
			})
			.populate('pickupCity')
			.populate('returnCity')
			.populate('promoCode')
			.sort({ createdAt: -1 })
			.exec()
	}

	async updateStatus(
		id: string,
		updateBookingStatusDto: UpdateBookingStatusDto,
	): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let updatedBooking!: Booking

			await session.withTransaction(
				async () => {
					const booking = await this.bookingModel.findById(id).session(session)
					if (!booking) {
						throw new NotFoundException(`Booking with ID ${id} not found`)
					}

					const nextStatus = updateBookingStatusDto.status
					if (booking.status === nextStatus) {
						updatedBooking = booking
						return
					}

					const allowed = ALLOWED_TRANSITIONS[booking.status] ?? []
					if (!allowed.includes(nextStatus)) {
						throw new BadRequestException(
							`Cannot transition booking from ${booking.status} to ${nextStatus}`,
						)
					}

					if (
						nextStatus === BookingStatus.CONFIRMED ||
						nextStatus === BookingStatus.ACTIVE
					) {
						const vehicle = await this.vehicleModel
							.findById(booking.vehicle)
							.session(session)
						this.assertVehicleBookable(vehicle)
					}

					if (nextStatus === BookingStatus.COMPLETED) {
						const today = new Date()
						today.setUTCHours(0, 0, 0, 0)
						if (today < booking.endDate) {
							throw new BadRequestException(
								'Booking cannot be completed before its end date',
							)
						}

						if (String(booking.pickupCity) !== String(booking.returnCity)) {
							await this.vehicleModel.findByIdAndUpdate(
								booking.vehicle,
								{ city: booking.returnCity },
								{ session },
							)
						}
					}

					booking.status = nextStatus
					updatedBooking = await booking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return updatedBooking
		} finally {
			await session.endSession()
		}
	}

	async cancelBooking(id: string, userId: string): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let updatedBooking!: Booking

			await session.withTransaction(
				async () => {
					const booking = await this.bookingModel.findById(id).session(session)
					if (!booking) {
						throw new NotFoundException(`Booking with ID ${id} not found`)
					}

					if (String(booking.user) !== String(userId)) {
						throw new ForbiddenException(
							'You can only cancel your own bookings',
						)
					}

					if (
						booking.status !== BookingStatus.PENDING &&
						booking.status !== BookingStatus.CONFIRMED &&
						booking.status !== BookingStatus.ACTIVE
					) {
						throw new BadRequestException(
							'Cannot cancel a completed or already cancelled booking',
						)
					}

					const now = new Date()
					const startDate = new Date(booking.startDate)
					const hoursUntilStart =
						(startDate.getTime() - now.getTime()) / MS_PER_HOUR

					let cancellationFee = 0

					if (hoursUntilStart > 168) {
						cancellationFee = 0
					} else if (hoursUntilStart >= 48 && hoursUntilStart <= 168) {
						cancellationFee = Number((booking.totalPrice * 0.25).toFixed(2))
					} else {
						const vehicle = await this.vehicleModel
							.findById(booking.vehicle)
							.session(session)
							.lean()
						const oneDayCharge = Number(vehicle?.pricePerDay ?? 0)
						const calculatedFee = booking.totalPrice * 0.5
						cancellationFee = Number(
							Math.max(calculatedFee, oneDayCharge).toFixed(2),
						)
					}

					booking.cancellationFee = cancellationFee

					if (cancellationFee > 0) {
						booking.cancellationFeePaid = false
					} else {
						booking.cancellationFeePaid = true
						booking.status = BookingStatus.CANCELLED

						if (booking.promoCode) {
							await this.promoCodeModel.updateOne(
								{ _id: booking.promoCode as any },
								{ $inc: { usageCount: -1 } },
								{ session },
							)
						}
					}

					updatedBooking = await booking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return updatedBooking
		} finally {
			await session.endSession()
		}
	}

	async applyPromo(
		id: string,
		promoCodeString?: string,
		userId?: string,
	): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let updatedBooking!: Booking

			await session.withTransaction(
				async () => {
					const booking = await this.bookingModel.findById(id).session(session)
					if (!booking) {
						throw new NotFoundException(`Booking with ID ${id} not found`)
					}

					if (userId && String(booking.user) !== String(userId)) {
						throw new ForbiddenException(
							'You can only modify your own bookings',
						)
					}

					if (booking.status !== BookingStatus.PENDING) {
						throw new BadRequestException(
							'Promo code can only be modified for pending bookings',
						)
					}

					const vehicle = await this.vehicleModel
						.findById(booking.vehicle)
						.session(session)
					this.assertVehicleBookable(vehicle)

					const oldPromoCodeId = booking.promoCode

					let promoCodeDoc: PromoCodeDocument | null = null
					let discountAmount = 0

					if (promoCodeString) {
						promoCodeDoc = await this.promoCodeModel
							.findOne({ code: promoCodeString.toUpperCase() })
							.session(session)

						if (!promoCodeDoc) {
							throw new BadRequestException('Invalid promo code')
						}

						const now = new Date()
						if (now < promoCodeDoc.startDate || now > promoCodeDoc.endDate) {
							throw new BadRequestException(
								'Promo code is expired or not active yet',
							)
						}

						if (
							promoCodeDoc.usageLimit > 0 &&
							promoCodeDoc.usageCount >= promoCodeDoc.usageLimit &&
							String(oldPromoCodeId) !== String(promoCodeDoc._id)
						) {
							throw new BadRequestException(
								'Promo code usage limit has been reached',
							)
						}

						if (
							promoCodeDoc.type === PromoCodeType.PER_VEHICLE &&
							String(promoCodeDoc.vehicle) !== String(vehicle._id)
						) {
							throw new BadRequestException(
								'This promo code is not valid for this vehicle',
							)
						}
					}

					if (String(oldPromoCodeId) !== String(promoCodeDoc?._id)) {
						if (oldPromoCodeId) {
							await this.promoCodeModel.updateOne(
								{ _id: oldPromoCodeId as PromoCodeDocument['_id'] },
								{ $inc: { usageCount: -1 } },
								{ session },
							)
						}
						if (promoCodeDoc) {
							await this.promoCodeModel.updateOne(
								{ _id: promoCodeDoc._id },
								{ $inc: { usageCount: 1 } },
								{ session },
							)
						}
					}

					const rentalDays = Math.round(
						(new Date(booking.endDate).getTime() -
							new Date(booking.startDate).getTime()) /
							MS_PER_DAY,
					)
					const pricePerDay = Number(vehicle.pricePerDay ?? 0)
					const rentalSubtotal = Number((pricePerDay * rentalDays).toFixed(2))

					if (promoCodeDoc) {
						discountAmount = Number(
							(
								(rentalSubtotal * promoCodeDoc.discountPercentage) /
								100
							).toFixed(2),
						)
					}

					const oneWayFee = Number(booking.oneWayFee ?? 0)
					const totalPrice = Number(
						(rentalSubtotal - discountAmount + oneWayFee).toFixed(2),
					)

					booking.promoCode = promoCodeDoc ? promoCodeDoc._id : undefined
					booking.discountAmount = discountAmount
					booking.totalPrice = totalPrice

					updatedBooking = await booking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return updatedBooking
		} finally {
			await session.endSession()
		}
	}

	async payCancellationFee(id: string, userId: string): Promise<Booking> {
		const session = await this.connection.startSession()
		try {
			let updatedBooking!: Booking

			await session.withTransaction(
				async () => {
					const booking = await this.bookingModel.findById(id).session(session)
					if (!booking) {
						throw new NotFoundException(`Booking with ID ${id} not found`)
					}

					if (String(booking.user) !== String(userId)) {
						throw new ForbiddenException(
							'You can only pay cancellation fees for your own bookings',
						)
					}

					if (booking.cancellationFee <= 0) {
						throw new BadRequestException(
							'No cancellation fee is due for this booking',
						)
					}

					if (booking.cancellationFeePaid) {
						throw new BadRequestException(
							'Cancellation fee has already been paid',
						)
					}

					booking.cancellationFeePaid = true
					booking.status = BookingStatus.CANCELLED

					updatedBooking = await booking.save({ session })
				},
				{
					readConcern: { level: 'majority' },
					writeConcern: { w: 'majority' },
				},
			)

			return updatedBooking
		} finally {
			await session.endSession()
		}
	}

	async deleteBooking(id: string): Promise<{ message: string }> {
		const booking = await this.bookingModel.findByIdAndDelete(id)
		if (!booking) throw new NotFoundException(`Booking with ID ${id} not found`)
		return { message: 'Booking successfully deleted' }
	}
}
