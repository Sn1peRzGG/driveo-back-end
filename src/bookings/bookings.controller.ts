import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	Req,
	UseGuards,
} from '@nestjs/common'
import {
	ApiBearerAuth,
	ApiOperation,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger'
import { Request } from 'express'
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { BookingsService } from './bookings.service'
import { CreateBookingDto } from './dto/create-booking.dto'
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto'

export interface AuthenticatedRequest extends Request {
	user: {
		_id: string
		role: string
	}
}

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
	constructor(private readonly bookingsService: BookingsService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new vehicle booking' })
	@ApiResponse({ status: 201, description: 'Booking successfully created.' })
	@ApiResponse({
		status: 400,
		description:
			'Vehicle is already booked, invalid range, or active booking limit reached.',
	})
	async createBooking(
		@Body() createBookingDto: CreateBookingDto,
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.create(createBookingDto, req.user._id)
	}

	@Get('quote')
	@ApiOperation({ summary: 'Get booking availability and price quote' })
	@ApiResponse({ status: 200, description: 'Booking quote calculated.' })
	async getBookingQuote(
		@Query('vehicleId') vehicleId: string,
		@Query('startDate') startDate: string,
		@Query('endDate') endDate: string,
		@Query('returnCity') returnCity?: string,
	) {
		return this.bookingsService.getBookingQuote({
			vehicleId,
			startDate,
			endDate,
			returnCity,
		})
	}

	@Get('my')
	@ApiOperation({ summary: 'Get current user bookings' })
	@ApiResponse({ status: 200, description: 'Bookings list retrieved.' })
	async getMyBookings(@Req() req: AuthenticatedRequest) {
		return this.bookingsService.getUserBookings(req.user._id)
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get single booking by ID' })
	@ApiResponse({ status: 200, description: 'Booking retrieved.' })
	async getBookingById(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.getBookingById(id, req.user._id, req.user.role)
	}

	@Get()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Read, 'Booking'))
	@ApiOperation({ summary: 'Get all bookings (Admin or higher)' })
	async getAllBookings() {
		return this.bookingsService.getAllBookings()
	}

	@Patch(':id/confirm-payment')
	@ApiOperation({ summary: 'Confirm payment for a pending booking' })
	@ApiResponse({ status: 200, description: 'Booking confirmed.' })
	async confirmPayment(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.confirmPayment(id, req.user._id)
	}

	@Patch(':id/status')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'Booking'))
	@ApiOperation({ summary: 'Update booking status (Admin or higher)' })
	async updateStatus(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Body() updateBookingStatusDto: UpdateBookingStatusDto,
	) {
		return this.bookingsService.updateStatus(id, updateBookingStatusDto)
	}

	@Patch(':id/pay-cancellation')
	@ApiOperation({ summary: 'Pay cancellation fee and finalise cancellation' })
	@ApiResponse({
		status: 200,
		description: 'Cancellation fee paid and booking cancelled.',
	})
	async payCancellationFee(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.payCancellationFee(id, req.user._id)
	}

	@Patch(':id/cancel')
	@ApiOperation({ summary: 'Cancel user booking' })
	@ApiResponse({ status: 200, description: 'Booking successfully cancelled.' })
	async cancelBooking(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.cancelBooking(id, req.user._id)
	}

	@Patch(':id/apply-promo')
	@ApiOperation({ summary: 'Apply or remove promo code for pending booking' })
	@ApiResponse({ status: 200, description: 'Promo code updated.' })
	async applyPromo(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Body() dto: { promoCode?: string },
		@Req() req: AuthenticatedRequest,
	) {
		return this.bookingsService.applyPromo(id, dto.promoCode, req.user._id)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'Booking'))
	@ApiOperation({ summary: 'Delete booking from database (Admin or higher)' })
	async deleteBooking(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.bookingsService.deleteBooking(id)
	}
}
