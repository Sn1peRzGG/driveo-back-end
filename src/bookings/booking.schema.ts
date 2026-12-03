import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import { Document } from 'mongoose'

export type BookingDocument = Booking & Document

export enum BookingStatus {
	PENDING = 'PENDING',
	CONFIRMED = 'CONFIRMED',
	ACTIVE = 'ACTIVE',
	COMPLETED = 'COMPLETED',
	CANCELLED = 'CANCELLED',
}

@Schema({
	timestamps: true,
	versionKey: false,
})
export class Booking {
	@Prop({
		type: String,
		default: () => randomUUID(),
	})
	_id!: string

	@Prop({
		type: String,
		ref: 'User',
		required: true,
	})
	user!: string

	@Prop({
		type: String,
		ref: 'Vehicle',
		required: true,
	})
	vehicle!: string

	@Prop({ required: true, type: Date })
	startDate!: Date

	@Prop({ required: true, type: Date })
	endDate!: Date

	@Prop({ type: String, ref: 'City', required: true })
	pickupCity!: string

	@Prop({ type: String, ref: 'City', required: true })
	returnCity!: string

	@Prop({
		required: true,
		min: 0,
	})
	totalPrice!: number

	@Prop({
		required: true,
		min: 0,
		default: 0,
	})
	oneWayFee!: number

	@Prop({
		type: String,
		ref: 'PromoCode',
	})
	promoCode?: string

	@Prop({
		required: true,
		min: 0,
		default: 0,
	})
	discountAmount!: number

	@Prop({
		required: true,
		min: 0,
		default: 0,
	})
	cancellationFee!: number

	@Prop({
		type: Boolean,
		default: false,
	})
	cancellationFeePaid!: boolean

	@Prop({
		type: String,
		enum: Object.values(BookingStatus),
		default: BookingStatus.PENDING,
	})
	status!: BookingStatus

	@Prop({ required: true })
	phoneNumber!: string
}

export const BookingSchema = SchemaFactory.createForClass(Booking)
BookingSchema.index({ vehicle: 1, status: 1, startDate: 1, endDate: 1 })
