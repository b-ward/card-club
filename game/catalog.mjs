export const gameTitles = {'500':'500', bridge:'German Bridge', trio:'Trio'};
export const gameIds = ['500','bridge','trio'];
export const gameId = id => gameIds.includes(id) ? id : '500';
