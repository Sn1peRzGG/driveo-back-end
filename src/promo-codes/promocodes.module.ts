import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { PromoCode, PromoCodeSchema } from './promo-code.schema'
import { PromoCodesController } from './promocodes.controller'
import { PromoCodesService } from './promocodes.service'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: PromoCode.name, schema: PromoCodeSchema },
		]),
	],
	controllers: [PromoCodesController],
	providers: [PromoCodesService],
	exports: [PromoCodesService, MongooseModule],
})
export class PromoCodesModule {}
