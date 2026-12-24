/* One man behind two records of a career: a starting player and his line in data/squad.json, a wonderkid at his club and
   his place on the transfer list. Pure. */
export const starterBehind = (player, starters) => starters.find(({ id, name }) => id === player.id && name === player.name);

export const clubManBehind = (offer, rivals) => offer.squadRef && rivals.find(({ id }) => id === offer.squadRef);
