import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  api,
  suppliesApi,
  supplyIsLow,
  type Category,
  type Product,
  type Supply,
} from '../../api';
import { Icon } from '../../components/Icon';

const fail = (e: unknown) => (e instanceof ApiError ? e.message : 'Erreur réseau');

/**
 * Suivi des articles consommables : bouteilles d'eau, sodas, ce que le gérant
 * décide de compter.
 *
 * Séparé du compteur `stock` des produits, qui s'applique à toute la carte dès
 * qu'on l'active. Ici on ne suit que ce qu'on a choisi, et un tajine reste un
 * tajine qu'on ne compte pas.
 */
export function StockAdmin() {
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ouvert, setOuvert] = useState<number | null>(null);

  const [nom, setNom] = useState('');
  const [unite, setUnite] = useState('bouteille');
  const [depart, setDepart] = useState('');
  const [seuil, setSeuil] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, c, p] = await Promise.all([suppliesApi.list(), api.categories(), api.products()]);
      setSupplies(s);
      setCategories(c);
      setProducts(p);
      setError(null);
    } catch (e) {
      setError(fail(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const agir = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await load();
      setError(null);
    } catch (e) {
      setError(fail(e));
    } finally {
      setBusy(false);
    }
  };

  const ajouter = () => {
    if (!nom.trim()) return;
    void agir(async () => {
      await suppliesApi.create({
        name: nom.trim(),
        unit: unite.trim() || 'unité',
        quantity: depart === '' ? 0 : Number(depart),
        threshold: seuil === '' ? 0 : Number(seuil),
      });
      setNom('');
      setDepart('');
      setSeuil('');
    });
  };

  const supprimer = (s: Supply) => {
    if (!window.confirm(`Ne plus suivre « ${s.name} » ? Ses règles seront supprimées.`)) return;
    void agir(() => suppliesApi.remove(s.id));
  };

  return (
    <div className="stock-admin">
      <div className="dash-head">
        <div>
          <h2 className="page-title">Stock</h2>
          <div className="muted">
            Les articles que vous voulez compter, et ce qui les fait baisser. Une vente ne sera
            jamais refusée faute de stock : le compteur peut passer en négatif, à vous de le
            corriger.
          </div>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      <section className="card">
        <div className="stock-add">
          <input
            className="input"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ajouter()}
            placeholder="Article à suivre (Bouteille d'eau 50cl…)"
          />
          <input
            className="input stock-small"
            value={unite}
            onChange={(e) => setUnite(e.target.value)}
            placeholder="unité"
            title="bouteille, canette, kg…"
          />
          <input
            className="input stock-small"
            value={depart}
            onChange={(e) => setDepart(e.target.value)}
            placeholder="qté"
            inputMode="decimal"
            title="Quantité en stock aujourd'hui"
          />
          <input
            className="input stock-small"
            value={seuil}
            onChange={(e) => setSeuil(e.target.value)}
            placeholder="alerte"
            inputMode="decimal"
            title="Alerte en dessous de cette quantité"
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={ajouter} disabled={busy}>
            Ajouter
          </button>
        </div>
      </section>

      {supplies.length === 0 ? (
        <p className="empty">
          Aucun article suivi. Commencez par les bouteilles d’eau : ajoutez-les ci-dessus, puis
          dites qu’une boisson chaude en consomme une.
        </p>
      ) : (
        <ul className="stock-list">
          {supplies.map((s) => (
            <SupplyRow
              key={s.id}
              supply={s}
              categories={categories}
              products={products}
              busy={busy}
              ouvert={ouvert === s.id}
              onToggle={() => setOuvert(ouvert === s.id ? null : s.id)}
              onAgir={agir}
              onSupprimer={() => supprimer(s)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

interface RowProps {
  supply: Supply;
  categories: Category[];
  products: Product[];
  busy: boolean;
  ouvert: boolean;
  onToggle: () => void;
  onAgir: (action: () => Promise<unknown>) => Promise<void>;
  onSupprimer: () => void;
}

function SupplyRow({
  supply,
  categories,
  products,
  busy,
  ouvert,
  onToggle,
  onAgir,
  onSupprimer,
}: RowProps) {
  const [mouvement, setMouvement] = useState('');
  // Une règle vise une catégorie OU un produit : le menu mélange les deux et
  // préfixe la valeur, plutôt que d'imposer un choix en deux temps.
  const [cible, setCible] = useState('');
  const [parUnite, setParUnite] = useState('1');

  const bas = supplyIsLow(supply);

  const bouger = (signe: 1 | -1) => {
    const n = Number(mouvement);
    if (!mouvement || Number.isNaN(n) || n <= 0) return;
    void onAgir(async () => {
      await suppliesApi.adjust(supply.id, signe * n);
      setMouvement('');
    });
  };

  const ajouterRegle = () => {
    if (!cible) return;
    const [genre, id] = cible.split(':');
    const n = Number(parUnite);
    void onAgir(async () => {
      await suppliesApi.addRule(supply.id, {
        [genre === 'cat' ? 'categoryId' : 'productId']: Number(id),
        perUnit: Number.isNaN(n) || n <= 0 ? 1 : n,
      });
      setCible('');
      setParUnite('1');
    });
  };

  const nomRegle = (r: Supply['rules'][number]) => {
    if (r.categoryId != null)
      return categories.find((c) => c.id === r.categoryId)?.name ?? `Catégorie #${r.categoryId}`;
    return products.find((p) => p.id === r.productId)?.name ?? `Produit #${r.productId}`;
  };

  return (
    <li className={`stock-item${bas ? ' is-low' : ''}`}>
      <div className="stock-head">
        <button type="button" className="stock-name" onClick={onToggle}>
          <Icon name={ouvert ? 'up' : 'down'} size={14} />
          <strong>{supply.name}</strong>
          <span className="muted">
            {' '}
            · {supply.rules.length} règle{supply.rules.length > 1 ? 's' : ''}
          </span>
        </button>
        <span className={`stock-qty${supply.quantity < 0 ? ' is-negative' : ''}`}>
          {supply.quantity} {supply.unit}
        </span>
        {bas && (
          <span className="pill pill-warn">
            <Icon name="alert" size={13} /> à recommander
          </span>
        )}
        <input
          className="input stock-small"
          value={mouvement}
          onChange={(e) => setMouvement(e.target.value)}
          placeholder="qté"
          inputMode="decimal"
        />
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => bouger(1)}
          disabled={busy}
          title="Réception de marchandise"
        >
          <Icon name="plus" size={14} />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => bouger(-1)}
          disabled={busy}
          title="Casse, perte ou correction"
        >
          <Icon name="minus" size={14} />
        </button>
        <button type="button" className="btn-link btn-danger" onClick={onSupprimer}>
          Suppr.
        </button>
      </div>

      {ouvert && (
        <div className="stock-rules">
          {supply.rules.length === 0 ? (
            <p className="muted">
              Rien ne fait encore baisser cet article. Ajoutez une règle ci-dessous.
            </p>
          ) : (
            <ul>
              {supply.rules.map((r) => (
                <li key={r.id}>
                  <span>
                    {r.perUnit} {supply.unit}
                    {r.perUnit > 1 ? 's' : ''} par {r.categoryId != null ? 'article de' : ''}{' '}
                    <strong>{nomRegle(r)}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn-link btn-danger"
                    onClick={() => void onAgir(() => suppliesApi.removeRule(supply.id, r.id))}
                  >
                    Retirer
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="stock-rule-add">
            <select className="input" value={cible} onChange={(e) => setCible(e.target.value)}>
              <option value="">Qu’est-ce qui le consomme ?</option>
              <optgroup label="Une catégorie entière">
                {categories.map((c) => (
                  <option key={`cat-${c.id}`} value={`cat:${c.id}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Un produit précis">
                {products.map((p) => (
                  <option key={`prod-${p.id}`} value={`prod:${p.id}`}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            </select>
            <input
              className="input stock-small"
              value={parUnite}
              onChange={(e) => setParUnite(e.target.value)}
              inputMode="decimal"
              title="Combien par unité vendue"
            />
            <span className="muted">par unité vendue</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={ajouterRegle}
              disabled={busy || !cible}
            >
              Ajouter la règle
            </button>
          </div>
          <div className="muted form-hint">
            Une règle sur un produit l’emporte sur celle de sa catégorie : le compteur ne baisse
            jamais deux fois pour la même vente.
          </div>
        </div>
      )}
    </li>
  );
}
