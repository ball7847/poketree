/* User-approved game learnsets are independent of immutable original references.
 * No family, move, level or evolution path has been approved for registration yet.
 * See dev-guide/design-summary.md for the schema and acquisition rules.
 */
window.POKE_GAME_LEARNSETS=Object.freeze({});
window.POKE_TECH_DATA=Object.freeze({
  // Historical save compatibility only: these unlocks are no longer usable.
  legacyTmIds:Object.freeze(["thunderbolt","swift","gust","quick-attack"]),
  materials:{ore:{name:"시연용 광석"},leaf:{name:"시연용 잎"}},
  demoFinds:["ore","leaf","tool:training-band","ore","leaf","tool:guard-charm"]
});
