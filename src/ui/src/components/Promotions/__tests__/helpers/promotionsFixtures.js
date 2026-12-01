// The offers the tests of the offers page list, as `GET /offers/public` gives them (UTC dates, `rate_type` 1 a percentage,
// `target` 1 the subtotal, 2 the delivery fee; `type` 2 a coupon with a code), and the clock they are read against.

// "Now" for every test: the 25th of November 2026, at noon of the machine's own day (the offers count calendar days in the
// customer's time zone, so the fixtures are built from local dates and pass in any zone)
export const NOW = new Date(2026, 10, 25, 12, 0, 0)

// The API's UTC text (`YYYY-MM-DD HH:mm:ss`) of `days` days from now, at `hour` local time
export const at = (days, hour = 12) => new Date(2026, 10, 25 + days, hour, 0, 0).toISOString().slice(0, 19).replace('T', ' ')

export const CAFE = { id: 1, name: 'Cafe Central', slug: 'cafe', logo: '' }
export const PIZZA = { id: 2, name: 'Pizza Hut', slug: 'pizza', logo: 'https://img/pizza.png' }
export const BURGER = { id: 3, name: 'Burger Barn', slug: 'burger', logo: '' }
export const SUSHI = { id: 4, name: 'Sushi Go', slug: 'sushi', logo: '' }

// 30% off the subtotal with a code: ends in 3 days, at two stores, with a minimum, a cap and a limit per customer
export const SUMMER = {
  id: 1,
  name: 'Summer Deal',
  description: 'Thirty percent off your order',
  type: 2,
  coupon: 'SUMMER',
  target: 1,
  rate_type: 1,
  rate: 30,
  minimum: 20,
  max_discount: 10,
  limit_per_user: 1,
  stackable: false,
  end: at(3),
  image: 'https://img/summer.png',
  businesses: [CAFE, PIZZA]
}

// Free delivery with no code: it applies by itself, ends in 2027
export const FREE_DELIVERY = {
  id: 2,
  name: 'Free Delivery',
  description: 'No delivery fee',
  type: 1,
  target: 2,
  rate_type: 1,
  rate: 100,
  stackable: true,
  end: at(68),
  businesses: [CAFE]
}

// $5 off with a code, no end date, at three stores
export const FIVE_OFF = {
  id: 3,
  name: 'Five Off',
  description: '',
  type: 2,
  coupon: 'FIVE',
  target: 1,
  rate_type: 2,
  rate: 5,
  minimum: 0,
  stackable: true,
  end: null,
  businesses: [PIZZA, BURGER, SUSHI]
}

export const OFFERS = [SUMMER, FREE_DELIVERY, FIVE_OFF]
