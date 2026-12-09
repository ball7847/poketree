/* Clean executable registry. Register only newly approved QM/SM definitions.
 * The pinned original move and learnset references are not executable.
 * Do not restore retired definitions or aliases from history/test fixtures.
 */
window.POKE_MOVE_DEFINITIONS=Object.freeze({});
window.POKE_MOVES=window.PokeMoveTags.registry(window.POKE_MOVE_DEFINITIONS);
window.POKE_MOVE_CUSTOM_MAP=Object.freeze({});
window.PokeMoveSlots=Object.freeze({
  slot:id=>window.POKE_MOVES[id]?.usage==="quick"?0:window.POKE_MOVES[id]?.usage==="strong"?1:-1
});
