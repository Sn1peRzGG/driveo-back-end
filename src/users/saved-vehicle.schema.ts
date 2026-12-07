import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document } from 'mongoose'

export type SavedVehicleDocument = SavedVehicle & Document

@Schema({ timestamps: true, versionKey: false })
export class SavedVehicle {
	@Prop({ type: String, ref: 'User', required: true, index: true })
	userId!: string

	@Prop({ type: String, ref: 'Vehicle', required: true, index: true })
	vehicleId!: string
}

export const SavedVehicleSchema = SchemaFactory.createForClass(SavedVehicle)

SavedVehicleSchema.index({ userId: 1, vehicleId: 1 }, { unique: true })
