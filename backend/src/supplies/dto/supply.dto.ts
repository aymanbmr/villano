import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateSupplyDto {
  @IsString()
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  quantity?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  threshold?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSupplyDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  threshold?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Réception de marchandise ou correction d'inventaire. On envoie l'écart, pas
 * le total : deux personnes qui comptent en même temps ne s'effacent pas
 * l'une l'autre, ce qu'un total absolu ferait sans prévenir.
 */
export class AdjustSupplyDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  delta: number;
}

export class CreateRuleDto {
  @IsOptional()
  @IsInt()
  categoryId?: number | null;

  @IsOptional()
  @IsInt()
  productId?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  perUnit?: number;
}
