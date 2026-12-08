import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import {
	LOG_LEVELS,
	LOG_RETENTION_SECONDS,
	type LogLevel,
} from './logs.constants'
import { makeImmutable } from './make-immutable'

@Schema({ versionKey: false, timestamps: false, collection: 'global_logs' })
export class GlobalLog {
	@Prop({ type: String, default: () => randomUUID() })
	_id!: string

	@Prop({ type: String, enum: LOG_LEVELS, required: true, index: true })
	level!: LogLevel

	@Prop({ type: String, required: true })
	method!: string

	@Prop({ type: String, required: true })
	path!: string

	@Prop({ type: String })
	query?: string

	@Prop({ type: Number, required: true, index: true })
	statusCode!: number

	@Prop({ type: Number, required: true })
	durationMs!: number

	@Prop({ type: String })
	ip?: string

	@Prop({ type: String })
	userAgent?: string

	@Prop({ type: String })
	browser?: string

	@Prop({ type: String, default: null, index: true })
	userId?: string | null

	@Prop({ type: String, default: null })
	userRole?: string | null

	@Prop({ type: String, index: true })
	event?: string

	@Prop({ type: String })
	eventEmail?: string

	@Prop({ type: String })
	eventUserId?: string

	@Prop({ type: String })
	errorMessage?: string

	@Prop({
		type: Date,
		default: () => new Date(),
		index: { expires: LOG_RETENTION_SECONDS },
	})
	createdAt!: Date
}

export const GlobalLogSchema = SchemaFactory.createForClass(GlobalLog)
makeImmutable(GlobalLogSchema)
