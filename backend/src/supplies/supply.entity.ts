import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MONEY } from '../database.js';

/**
 * Un article dont on suit le stock : bouteilles d'eau, sodas, gaz…
 *
 * Volontairement séparé du compteur `stock` des produits, qui existe déjà mais
 * s'applique à TOUS les produits dès qu'on l'active. Un café ne compte pas ses
 * tajines ; il compte ses bouteilles. Ici on ne suit que ce qu'on a choisi de
 * suivre, et le reste de la carte n'est pas encombré.
 */
@Entity('supplies')
export class Supply {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  /** « bouteille », « canette », « kg »… Affiché tel quel à côté du nombre. */
  @Column({ default: 'unité' })
  unit: string;

  // Décimal plutôt qu'entier : une recette peut consommer un demi-litre, et
  // une colonne entière arrondirait la consommation sans rien dire.
  @Column({ type: MONEY, default: 0 })
  quantity: number;

  /** En dessous, l'écran passe l'article en alerte. 0 = pas d'alerte. */
  @Column({ type: MONEY, default: 0 })
  threshold: number;

  @Column({ default: true })
  isActive: boolean;

  @OneToMany(() => SupplyRule, (rule) => rule.supply, { eager: true, cascade: true })
  rules: SupplyRule[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

/**
 * Ce qui fait baisser un article, et de combien.
 *
 * Deux façons de viser : une catégorie entière — chaque boisson chaude servie
 * consomme une bouteille d'eau — ou un produit précis, pour un soda qui se
 * vend tel quel. Une règle vise l'un ou l'autre, jamais les deux.
 *
 * Table séparée plutôt que deux colonnes sur l'article : la même bouteille
 * d'eau accompagne les boissons chaudes ET les tajines, et il faut pouvoir
 * ajouter la seconde règle sans défaire la première.
 */
@Entity('supply_rules')
export class SupplyRule {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Supply, (supply) => supply.rules, { onDelete: 'CASCADE' })
  supply: Supply;

  @Column()
  supplyId: number;

  @Column({ type: 'integer', nullable: true })
  categoryId: number | null;

  @Column({ type: 'integer', nullable: true })
  productId: number | null;

  /** Combien d'articles par unité vendue. 1 bouteille par café, par exemple. */
  @Column({ type: MONEY, default: 1 })
  perUnit: number;
}
