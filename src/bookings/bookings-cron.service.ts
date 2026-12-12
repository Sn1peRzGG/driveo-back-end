import { Injectable, Logger } from '@nestjs/common'
import { InjectConnection, InjectModel } from '@nestjs/mongoose'
import { Cron, CronExpression } from '@nestjs/schedule'
import { ClientSession, Connection, Model } from 'mongoose'
import { PromoCode, PromoCodeDocument } from '../promo-codes/promo-code.schema'
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema'
import { Booking, BookingDocument, BookingStatus } from './booking.schema'

const PENDING_TIMEOUT_MS = 30 * 60 * 1000
const BATCH_LIMIT = 100

@Injectable()
export class BookingsCronService {
	private readonly logger = new Logger(BookingsCronService.name)
	private isRunning = false

	constructor(
		@InjectConnection() private readonly connection: Connection,
		@InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
		@InjectModel(Vehicle.name) private vehicleModel: Model<VehicleDocument>,
		@InjectModel(PromoCode.name)
		private promoCodeModel: Model<PromoCodeDocument>,
	) {}

	@Cron(CronExpression.EVERY_30_MINUTES)
	async handleBookingsLifecycle() {
		if (this.isRunning) return
		this.isRunning = true

		try {
			await this.activateConfirmedBookings()
			await this.completeExpiredActiveBookings()
			await this.cancelExpiredPendingBookings()
		} catch (error) {
			this.logger.error('Error in bookings lifecycle cron', error)
		} finally {
			this.isRunning = false
		}
	}

	private async activateConfirmedBookings() {
		const now = new Date()
		const bookings = await this.bookingModel
			.find({
				status: BookingStatus.CONFIRMED,
				startDate: { $lte: now },
			})
			.limit(BATCH_LIMIT)
			.lean()

		for (const item of bookings) {
			await this.runInSession(async session => {
				const booking = await this.bookingModel
					.findOne({ _id: item._id, status: BookingStatus.CONFIRMED })
					.session(session)
				if (!booking) return

				const vehicle = await this.vehicleModel
					.findOne({
						_id: booking.vehicle as any,
						isDeleted: false,
						isAvailable: true,
					})
					.session(session)
					.lean()
				if (!vehicle) {
					this.logger.warn(
						`Skip activating booking ${booking._id}: vehicle unavailable`,
					)
					return
				}

				booking.status = BookingStatus.ACTIVE
				await booking.save({ session })
			})
		}
	}

	private async completeExpiredActiveBookings() {
		const todayUtc = new Date()
		todayUtc.setUTCHours(0, 0, 0, 0)

		const bookings = await this.bookingModel
			.find({
				status: BookingStatus.ACTIVE,
				endDate: { $lte: todayUtc },
			})
			.limit(BATCH_LIMIT)
			.lean()

		for (const item of bookings) {
			await this.runInSession(async session => {
				const booking = await this.bookingModel
					.findOne({ _id: item._id, status: BookingStatus.ACTIVE })
					.session(session)
				if (!booking) return

				if (String(booking.pickupCity) !== String(booking.returnCity)) {
					await this.vehicleModel.findByIdAndUpdate(
						booking.vehicle,
						{ city: booking.returnCity },
						{ session },
					)
				}

				booking.status = BookingStatus.COMPLETED
				await booking.save({ session })
			})
		}
	}

	private async cancelExpiredPendingBookings() {
		const cutoff = new Date(Date.now() - PENDING_TIMEOUT_MS)

		const bookings = await this.bookingModel
			.find({
				status: BookingStatus.PENDING,
				createdAt: { $lte: cutoff },
			})
			.limit(BATCH_LIMIT)
			.lean()

		for (const item of bookings) {
			await this.runInSession(async session => {
				const booking = await this.bookingModel
					.findOne({ _id: item._id, status: BookingStatus.PENDING })
					.session(session)
				if (!booking) return

				booking.status = BookingStatus.CANCELLED
				await booking.save({ session })

				if (booking.promoCode) {
					await this.promoCodeModel.updateOne(
						{ _id: booking.promoCode as any, usageCount: { $gt: 0 } },
						{ $inc: { usageCount: -1 } },
						{ session },
					)
				}
			})
		}
	}

	private async runInSession(fn: (session: ClientSession) => Promise<void>) {
		const session = await this.connection.startSession()
		try {
			await session.withTransaction(async () => fn(session), {
				readConcern: { level: 'majority' },
				writeConcern: { w: 'majority' },
			})
		} finally {
			await session.endSession()
		}
	}
}
