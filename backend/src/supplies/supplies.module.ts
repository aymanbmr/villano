import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../products/product.entity.js';
import { Supply, SupplyRule } from './supply.entity.js';
import { SuppliesService } from './supplies.service.js';
import { SuppliesController } from './supplies.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Supply, SupplyRule, Product])],
  controllers: [SuppliesController],
  providers: [SuppliesService],
  // Les commandes s'en servent pour décompter au moment de la vente
  exports: [SuppliesService],
})
export class SuppliesModule {}
