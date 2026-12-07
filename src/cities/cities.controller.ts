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
import { CitiesService } from './cities.service'
import { CreateCityDto } from './dto/create-city.dto'
import { UpdateCityDto } from './dto/update-city.dto'

@ApiTags('Cities')
@Controller('cities')
export class CitiesController {
	constructor(private readonly citiesService: CitiesService) {}

	@Get()
	@ApiOperation({ summary: 'Get all cities' })
	findAll() {
		return this.citiesService.findAll()
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get city by ID' })
	findOne(@Param('id') id: string) {
		return this.citiesService.findOne(id)
	}

	@Post()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'City'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Create a city (Fleet admin and higher)' })
	create(@Body() dto: CreateCityDto) {
		return this.citiesService.create(dto)
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'City'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update a city (Fleet admin and higher)' })
	update(@Param('id') id: string, @Body() dto: UpdateCityDto) {
		return this.citiesService.update(id, dto)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'City'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete a city (Fleet admin and higher)' })
	remove(@Param('id') id: string) {
		return this.citiesService.remove(id)
	}
}
