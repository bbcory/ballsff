import { checkPassword } from './src/lib/league.server';

console.log("Testing password 'COMMISSIONER_PASSWORD':", checkPassword(process.env.COMMISSIONER_PASSWORD));
console.log("Testing password 'LEAGUE_PASSWORD':", checkPassword(process.env.LEAGUE_PASSWORD));
console.log("Testing wrong password:", checkPassword("wrong"));
