const dotenv = require('dotenv');
const path = require('path');

console.log('Current working directory:', process.cwd());
console.log('Looking for .env in:', path.resolve(process.cwd(), '.env'));

const result = dotenv.config();

if (result.error) {
    console.error('Dotenv error:', result.error);
} else {
    console.log('Dotenv parsed:', result.parsed);
}

console.log('BIZZAR_KLINE_DATA_URL:', process.env.BIZZAR_KLINE_DATA_URL);
