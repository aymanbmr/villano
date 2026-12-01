import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Product } from '../products/product.entity.js';
import { Supply, SupplyRule } from './supply.entity.js';
import {
  AdjustSupplyDto,
  CreateRuleDto,
  CreateSupplyDto,
  UpdateSupplyDto,
} from './dto/supply.dto.js';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Ce qu'une commande consomme : productId + quantité vendue. */
export interface ConsumedLine {
  productId: number | null;
  quantity: number;
}

@Injectable()
export class SuppliesService {
  constructor(
    @InjectRepository(Supply) private readonly supplies: Repository<Supply>,
    @InjectRepository(SupplyRule) private readonly rules: Repository<SupplyRule>,
  ) {}

  findAll() {
    return this.supplies.find({ order: { isActive: 'DESC', name: 'ASC' } });
  }

  async findOne(id: number) {
    const supply = await this.supplies.findOneBy({ id });
    if (!supply) throw new NotFoundException(`Article ${id} introuvable`);
    return supply;
  }

  create(dto: CreateSupplyDto) {
    return this.supplies.save(this.supplies.create({ ...dto, rules: [] }));
  }

  async update(id: number, dto: UpdateSupplyDto) {
    const supply = await this.findOne(id);
    Object.assign(supply, dto);
    return this.supplies.save(supply);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.supplies.delete(id); // les règles suivent, onDelete CASCADE
    return { deleted: true };
  }

  /** Réception ou correction : on applique l'écart au compteur. */
  async adjust(id: number, dto: AdjustSupplyDto) {
    const supply = await this.findOne(id);
    supply.quantity = round2(supply.quantity + dto.delta);
    return this.supplies.save(supply);
  }

  async addRule(id: number, dto: CreateRuleDto) {
    await this.findOne(id);
    const categoryId = dto.categoryId ?? null;
    const productId = dto.productId ?? null;
    // Une règle qui viserait les deux serait ambiguë : faut-il compter une
    // fois ou deux pour un produit de cette catégorie ? On refuse plutôt que
    // de trancher à la place du gérant.
    if ((categoryId === null) === (productId === null)) {
      throw new BadRequestException('Choisissez soit une catégorie, soit un produit.');
    }
    const rule = this.rules.create({
      supplyId: id,
      categoryId,
      productId,
      perUnit: dto.perUnit ?? 1,
    });
    await this.rules.save(rule);
    return this.findOne(id);
  }

  async removeRule(id: number, ruleId: number) {
    await this.rules.delete({ id: ruleId, supplyId: id });
    return this.findOne(id);
  }

  // ---------------------------------------------------------------------------
  // Consommation à la vente
  // ---------------------------------------------------------------------------

  /**
   * Retranche du stock ce que ces lignes consomment. `sens` vaut -1 à la vente
   * et +1 à l'annulation.
   *
   * Aucun contrôle de disponibilité, et c'est délibéré : un café doit pouvoir
   * servir même quand le compteur est faux. Le stock peut donc passer sous
   * zéro, ce que l'écran du gérant signale en rouge — un chiffre négatif se
   * corrige, une vente refusée au comptoir ne se rattrape pas.
   *
   * Prend le `manager` de la transaction de la commande : si l'enregistrement
   * de la vente échoue, la consommation est annulée avec elle.
   */
  async applyToStock(manager: EntityManager, lines: ConsumedLine[], sens: 1 | -1) {
    const ids = [...new Set(lines.map((l) => l.productId).filter((id): id is number => id != null))];
    if (ids.length === 0) return;

    const supplies = await manager.getRepository(Supply).find({ where: { isActive: true } });
    const avecRegles = supplies.filter((s) => s.rules?.length);
    if (avecRegles.length === 0) return;

    const products = await manager.getRepository(Product).find({ where: { id: In(ids) } });
    const categorieDe = new Map(products.map((p) => [p.id, p.categoryId]));

    // Combien de chaque produit, toutes lignes confondues
    const vendus = new Map<number, number>();
    for (const l of lines) {
      if (l.productId == null) continue;
      vendus.set(l.productId, (vendus.get(l.productId) ?? 0) + l.quantity);
    }

    for (const supply of avecRegles) {
      let total = 0;
      for (const [productId, quantite] of vendus) {
        const categoryId = categorieDe.get(productId) ?? null;
        // Une règle sur le produit l'emporte sur une règle de catégorie : elle
        // est plus précise, et les additionner compterait deux fois pour un
        // soda qui aurait les deux.
        const surLeProduit = supply.rules.find((r) => r.productId === productId);
        const regle =
          surLeProduit ??
          (categoryId != null ? supply.rules.find((r) => r.categoryId === categoryId) : undefined);
        if (regle) total += regle.perUnit * quantite;
      }
      if (total === 0) continue;
      supply.quantity = round2(supply.quantity + sens * total);
      await manager.getRepository(Supply).save(supply);
    }
  }
}
