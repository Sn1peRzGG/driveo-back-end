import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Brand, BrandSchema } from '../brands/brand.schema'
import { ModelSchema } from '../models/model.schema'
import { PromoCode, PromoCodeSchema } from './promo-code.schema'
import { PromoCodesController } from './promocodes.controller'
import { PromoCodesService } from './promocodes.service'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: PromoCode.name, schema: PromoCodeSchema },
			{ name: Brand.name, schema: BrandSchema },
			{ name: Model.name, schema: ModelSchema },
		]),
	],
	controllers: [PromoCodesController],
	providers: [PromoCodesService],
	exports: [PromoCodesService, MongooseModule],
})
export class PromoCodesModule {}
