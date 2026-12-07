import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Brand, BrandSchema } from '../brands/brand.schema'
import { Vehicle, VehicleSchema } from '../vehicles/vehicle.schema'
import { ModelSchema } from './model.schema'
import { ModelsController } from './models.controller'
import { ModelsService } from './models.service'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: Model.name, schema: ModelSchema },
			{ name: Brand.name, schema: BrandSchema },
			{ name: Vehicle.name, schema: VehicleSchema },
		]),
	],
	controllers: [ModelsController],
	providers: [ModelsService],
})
export class ModelsModule {}
