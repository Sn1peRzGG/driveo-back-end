import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { CreateOneWayFeeDto } from './dto/create-one-way-fee.dto'
import { OneWayFeesService } from './one-way-fees.service'

@ApiTags('One-way fees')
@Controller('one-way-fees')
export class OneWayFeesController {
	constructor(private readonly oneWayFeesService: OneWayFeesService) {}

	@Get()
	@ApiOperation({ summary: 'Get all configured one-way fees' })
	findAll() {
		return this.oneWayFeesService.findAll()
	}

	@Post()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'OneWayFee'))
	@ApiBearerAuth()
	@ApiOperation({
		summary: 'Create a one-way fee (Fleet admin and higher)',
	})
	create(@Body() dto: CreateOneWayFeeDto) {
		return this.oneWayFeesService.create(dto)
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'OneWayFee'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update a one-way fee (Fleet admin and higher)' })
	update(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Body() dto: CreateOneWayFeeDto,
	) {
		return this.oneWayFeesService.update(id, dto)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'OneWayFee'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete a one-way fee (Fleet admin and higher)' })
	remove(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.oneWayFeesService.remove(id)
	}

	@Get('calculate')
	@ApiOperation({ summary: 'Get one-way fee between two cities' })
	calculateFee(
		@Query('originCityId', new ParseUUIDPipe()) originCityId: string,
		@Query('destinationCityId', new ParseUUIDPipe()) destinationCityId: string,
	) {
		return this.oneWayFeesService.findByRoute(originCityId, destinationCityId)
	}
}
