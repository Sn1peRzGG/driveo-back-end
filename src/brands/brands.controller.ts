import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	Patch,
	Post,
	UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { BrandsService } from './brands.service'
import { CreateBrandDto } from './dto/create-brand.dto'
import { UpdateBrandDto } from './dto/update-brand.dto'

@ApiTags('Brands')
@Controller('brands')
export class BrandsController {
	constructor(private readonly brandsService: BrandsService) {}

	@Get()
	@ApiOperation({ summary: 'Get all brands' })
	findAll() {
		return this.brandsService.findAll()
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get brand by ID' })
	findOne(@Param('id') id: string) {
		return this.brandsService.findOne(id)
	}

	@Post()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'Brand'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Create a brand (Fleet admin and higher)' })
	create(@Body() dto: CreateBrandDto) {
		return this.brandsService.create(dto)
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'Brand'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update a brand (Fleet admin and higher)' })
	update(@Param('id') id: string, @Body() dto: UpdateBrandDto) {
		return this.brandsService.update(id, dto)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'Brand'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete a brand (Fleet admin and higher)' })
	remove(@Param('id') id: string) {
		return this.brandsService.remove(id)
	}
}
