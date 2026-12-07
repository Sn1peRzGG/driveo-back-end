import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { ModelSchema, Model as CarModel } from '../models/model.schema'
import { Vehicle, VehicleSchema } from '../vehicles/vehicle.schema'
import { Brand, BrandSchema } from './brand.schema'
import { BrandsController } from './brands.controller'
import { BrandsService } from './brands.service'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: Brand.name, schema: BrandSchema },
			{ name: CarModel.name, schema: ModelSchema },
			{ name: Vehicle.name, schema: VehicleSchema },
		]),
	],
	controllers: [BrandsController],
	providers: [BrandsService],
})
export class BrandsModule {}
