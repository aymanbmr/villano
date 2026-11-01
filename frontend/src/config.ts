// Printed on every ticket header/footer. Edit to match the restaurant.
export const RESTAURANT = {
  name: 'Villano',
  subtitle: 'Café & Restaurant',
  address: 'Adresse du restaurant',
  phone: 'Tél : 05 00 00 00 00',
  footer: 'Merci de votre visite, à bientôt !',
};

// Gestion du stock : compteurs sur les produits, alertes de stock bas et
// blocage des produits épuisés. Mettre à true pour la réactiver — et passer
// STOCK_ENABLED=true dans backend/.env pour que le serveur suive.
export const SHOW_STOCK = false;

/**
 * L'application mobile est faite pour le gérant : carte, ventes, employés —
 * pas la caisse, qui n'a rien à faire sur un téléphone pendant le service.
 *
 * Elle s'annonce de deux façons, selon la manière dont elle a été installée.
 *
 * L'application Android passe par son user agent, et non par l'adresse : la
 * coque recharge la page à l'occasion, et un paramètre d'URL se perdrait au
 * passage — la caisse réapparaîtrait sans qu'on comprenne pourquoi.
 *
 * Sur iPhone il n'y a pas de coque : on ajoute le site à l'écran d'accueil, et
 * iOS relance exactement l'adresse enregistrée à ce moment-là. Le paramètre y
 * est donc stable, là où il ne l'était pas dans la coque. Le routeur ne touche
 * qu'au fragment, jamais à la requête, donc il survit aussi à la navigation.
 *
 * C'est un choix d'affichage, pas une barrière : le jeton du gérant ouvre
 * toutes les routes de l'API, ici comme ailleurs.
 */
export const IS_ADMIN_APP =
  (typeof navigator !== 'undefined' && / VillanoAdmin\b/.test(navigator.userAgent)) ||
  (typeof location !== 'undefined' && /[?&]gerant=1(&|$)/.test(location.search));
