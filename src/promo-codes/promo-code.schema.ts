import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import { Document } from 'mongoose'

export type PromoCodeDocument = PromoCode & Document

export enum PromoCodeType {
	GLOBAL = 'GLOBAL',
	PER_VEHICLE = 'PER_VEHICLE',
}

@Schema({
	timestamps: true,
	versionKey: false,
})
export class PromoCode {
	@Prop({
		type: String,
		default: () => randomUUID(),
	})
	_id!: string

	@Prop({
		required: true,
		unique: true,
		uppercase: true,
		trim: true,
	})
	code!: string

	@Prop({
		type: String,
		enum: Object.values(PromoCodeType),
		required: true,
	})
	type!: PromoCodeType

	@Prop({
		type: String,
		ref: 'Vehicle',
		required: function (this: PromoCode) {
			return this.type === PromoCodeType.PER_VEHICLE
		},
	})
	vehicle?: string

	@Prop({
		required: true,
		min: 0,
		max: 100,
	})
	discountPercentage!: number

	@Prop({
		required: true,
		type: Date,
	})
	startDate!: Date

	@Prop({
		required: true,
		type: Date,
	})
	endDate!: Date

	@Prop({
		required: true,
		min: 0,
		default: 0,
	})
	usageLimit!: number

	@Prop({
		required: true,
		min: 0,
		default: 0,
	})
	usageCount!: number
}

export const PromoCodeSchema = SchemaFactory.createForClass(PromoCode)
