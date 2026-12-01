/*
 * Names for the computer players. Three are drawn at random for each game;
 * the player can also draw others or type their own (see new-game.js).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BarbuNames = factory();
})(this, function () {
  "use strict";

  const NAMES = [
    // French
    "Léa", "Hugo", "Chloé", "Lucas", "Camille", "Arthur", "Manon", "Théo", "Zoé", "Jules",
    "Amélie", "Gaspard", "Margaux", "Louise", "Raphaël", "Juliette", "Antoine", "Pauline", "Mathis", "Clémence",
    "Baptiste", "Élodie", "Maxime", "Océane", "Bastien", "Noémie", "Quentin", "Agathe", "Romain", "Capucine",
    "Gabin", "Apolline", "Firmin", "Solène", "Augustin", "Héloïse", "Marcel", "Simone", "Gérard", "Josette",
    "Lucien", "Odette", "Fernand", "Ginette", "Raymond", "Paulette", "Yvon", "Mireille", "Bernard", "Colette",
    // Spanish and Latin American
    "Mateo", "Sofía", "Diego", "Lucía", "Carmen", "Rafael", "Valentina", "Javier", "Isabela", "Pablo",
    "Ximena", "Andrés", "Catalina", "Joaquín", "Paloma", "Emilio", "Renata", "Tomás", "Fernanda", "Ignacio",
    // Italian
    "Giulia", "Marco", "Elena", "Paolo", "Chiara", "Lorenzo", "Francesca", "Matteo", "Alessia", "Giovanni",
    "Beatrice", "Riccardo", "Martina", "Davide", "Ludovica", "Edoardo",
    // German and Nordic
    "Leon", "Hanna", "Felix", "Ingrid", "Jonas", "Greta", "Lukas", "Frieda", "Moritz", "Lena",
    "Anton", "Mila", "Henrik", "Astrid", "Nils", "Sigrid", "Emil", "Liv",
    // English
    "Oscar", "Emma", "Oliver", "Alice", "Henry", "Grace", "Jack", "Ruby", "George", "Isla",
    "Arthur", "Poppy", "Freddie", "Matilda",
    // From everywhere
    "Inès", "Samir", "Lina", "Nadia", "Karim", "Yasmine", "Rayan", "Amira", "Malik", "Selma",
    "Kenji", "Aiko", "Wei", "Mei", "Arjun", "Priya", "Kofi", "Amara", "Tariq", "Leila",
    "Dmitri", "Anya", "Mikhail", "Olga", "Kalani", "Ana", "Joao", "Bianca", "Nikos", "Eleni",
  ];

  /** Every name once (a few appear in two lists above). */
  const POOL = [...new Set(NAMES)];

  /**
   * Draws `count` different names, never one of `avoid` (case is ignored).
   * `random` is a function returning a number in [0, 1).
   */
  function draw(count, avoid = [], random = Math.random) {
    const taken = new Set(avoid.map((name) => String(name).trim().toLowerCase()));
    const left = POOL.filter((name) => !taken.has(name.toLowerCase()));
    const picked = [];
    while (picked.length < count && left.length > 0) {
      picked.push(left.splice(Math.floor(random() * left.length), 1)[0]);
    }
    return picked;
  }

  return { POOL, draw };
});
