import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { AdminOnly } from '../auth/auth.decorators.js';
import { SuppliesService } from './supplies.service.js';
import {
  AdjustSupplyDto,
  CreateRuleDto,
  CreateSupplyDto,
  UpdateSupplyDto,
} from './dto/supply.dto.js';

// Le suivi de stock est une affaire de gérant : la caisse n'a rien à y faire,
// elle consomme sans le savoir.
@AdminOnly()
@Controller('supplies')
export class SuppliesController {
  constructor(private readonly supplies: SuppliesService) {}

  @Get()
  findAll() {
    return this.supplies.findAll();
  }

  @Post()
  create(@Body() dto: CreateSupplyDto) {
    return this.supplies.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSupplyDto) {
    return this.supplies.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.supplies.remove(id);
  }

  /** Réception de marchandise ou correction d'inventaire. */
  @Patch(':id/adjust')
  adjust(@Param('id', ParseIntPipe) id: number, @Body() dto: AdjustSupplyDto) {
    return this.supplies.adjust(id, dto);
  }

  @Post(':id/rules')
  addRule(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateRuleDto) {
    return this.supplies.addRule(id, dto);
  }

  @Delete(':id/rules/:ruleId')
  removeRule(
    @Param('id', ParseIntPipe) id: number,
    @Param('ruleId', ParseIntPipe) ruleId: number,
  ) {
    return this.supplies.removeRule(id, ruleId);
  }
}
