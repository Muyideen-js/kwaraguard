// Writes data/seed.json: fictional reports for the demo. Run: npm run seed
// Every event, landmark and detail is invented. Only the area names are real.
// Columns: type, area, hours ago, reported after (min), verified, landmark, headline, summary, what was said (optional, Yoruba)
import { writeFileSync } from 'node:fs';
import { findArea, lgaShapes } from '../server/places.js';
import { pointInFeature } from '../server/geo.js';

const V = true, N = false;
const ROWS = [
  ['robbery', 'Tanke', 1.2, 10, N, 'Blue Gate Pharmacy', 'Phone snatched by two men on a motorcycle', 'The resident reports that two men on a motorcycle snatched a phone from a student walking home. One of them showed a knife. Nobody was hurt and they rode off towards the main road.', 'Àwọn ọkùnrin méjì lórí ọ̀kadà já fóònù gbà lọ́wọ́ akẹ́kọ̀ọ́ kan ní Tanke. Ọ̀kan nínú wọn mú ọ̀bẹ dání.'],
  ['suspicious_activity', 'Offa Garage', 3.5, 25, N, 'Sunrise Tyre Shop', 'Unknown men watching parked buses', 'The resident reports three unknown men checking the doors of parked buses for over an hour. They left when a driver approached them. Nothing was taken.'],
  ['theft', 'Oja Oba', 5, 40, N, 'the cloth stalls', 'Purse stolen at the market', 'The resident reports that a purse with cash was taken from a bag while they were paying for cloth. They did not see who took it.', 'Olè jí pọ́ọ̀sì mi ní Ọjà Ọba láàárọ̀ yìí.'],
  ['assault', 'Challenge', 8, 15, V, 'Golden Plate Restaurant', 'Fight left one man injured', 'The resident reports a fight between two men outside a restaurant. One had a cut on his head and was taken to a clinic by friends. The other man left on foot.'],
  ['theft', 'Tanke', 14, 60, N, 'Palm View Hostel', 'Laptop taken from a hostel room', 'The resident reports that a laptop and charger were taken from a locked hostel room during the day. The window net had been cut.'],
  ['kidnapping', 'Igbaja', 19, 20, V, 'the old cassava mill', 'Farmer taken on the farm road', 'The resident reports that a farmer was taken by about four armed men on the farm road in the evening. The men went into the bush on foot. The family has not been contacted.', 'Àwọn ajínigbé gbé àgbẹ̀ kan lọ ní ọ̀nà oko ní Igbaja. Wọ́n tó mẹ́rin, wọ́n sì ní ìbọn.'],
  ['robbery', 'Gaa Akanbi', 22, 30, V, 'Hilltop Provisions', 'Shop robbed at closing time', 'The resident reports that two men entered a provisions shop at closing time and took the day\'s sales at gunpoint. The shopkeeper was not hurt.'],
  ['other', 'GRA', 27, 120, N, 'the children\'s playground', 'Street lights cut down', 'The resident reports that the cables of four street lights were cut overnight. The road is now fully dark.'],
  ['theft', 'Offa', 31, 45, N, 'Station Road Bakery', 'Motorcycle stolen outside a bakery', 'The resident reports that a red motorcycle was stolen while its owner was buying bread. It was locked. Two people nearby saw a man push it away.', 'Wọ́n jí ọ̀kadà mi níwájú ilé búrẹ́dì ní Ọ̀fà lánàá.'],
  ['suspicious_activity', 'Tanke', 38, 35, V, 'Cedar Court Estate', 'Same car circling the estate at night', 'The resident reports a grey car with covered plates driving slowly round the estate three nights in a row. It did not stop.'],
  ['robbery', 'Sango', 44, 20, N, 'Royal Crest Filling Station', 'Passenger robbed in a shared taxi', 'The resident reports being robbed of a phone and cash by two other passengers in a shared taxi. The driver did not stop when asked.'],
  ['assault', 'Omu Aran', 50, 90, V, 'the community hall', 'Trader slapped and pushed in a dispute', 'The resident reports that a trader was slapped and pushed to the ground in an argument over a stall. She has a bruised arm.'],
  ['theft', 'Adewole', 55, 180, N, 'Greenfield Nursery School', 'Generator stolen from a school', 'The resident reports that a small generator was taken from a school store over the weekend. The padlock was broken.'],
  ['kidnapping', 'Jebba', 61, 15, V, 'Riverbank Motel', 'Attempted abduction of a driver', 'The resident reports that men in a black jeep tried to force a driver out of his car. He got away when a truck stopped behind them.'],
  ['robbery', 'Tanke', 70, 25, V, 'Scholars\' Print Shop', 'Student robbed at knifepoint', 'The resident reports that a student was robbed of a phone by a man with a knife at about ten at night. The student was not injured.'],
  ['suspicious_activity', 'Kaiama', 76, 240, N, 'the dry-season well', 'Strangers camping near the well', 'The resident reports a group of about eight strangers camping near a well for two days. They avoid speaking to villagers.'],
  ['theft', 'Taiwo', 83, 30, V, 'Crown Electronics', 'Phones taken from a display', 'The resident reports that three phones were taken from a shop display while the seller was serving another customer.'],
  ['other', 'Share', 90, 60, N, 'the primary school bridge', 'Small bridge damaged on purpose', 'The resident reports that planks were pulled off a footbridge used by school children. It is not safe to cross.'],
  ['robbery', 'Tanke', 101, 20, N, 'Maple Street junction', 'Motorcycle rider robbed of his bike', 'The resident reports that a rider was asked to stop by a passenger, then pushed off by two waiting men who took the motorcycle.', 'Wọ́n gba ọ̀kadà lọ́wọ́ ọlọ́kadà kan ní Tanke. Èrò tó gbé ló ní kó dúró.'],
  ['assault', 'Maraba', 110, 40, N, 'the bus ticket office', 'Bus conductor beaten by passengers', 'The resident reports that a conductor was beaten by three passengers over change. He has a swollen eye.'],
  ['theft', 'Patigi', 120, 300, V, 'the regatta ground', 'Fishing nets stolen overnight', 'The resident reports that four fishing nets were taken from the river bank overnight.'],
  ['suspicious_activity', 'Fate', 131, 50, N, 'Silver Oak Apartments', 'Man photographing house gates', 'The resident reports a man photographing the gates of several houses. He said he was from a survey company but had no ID.'],
  ['kidnapping', 'Okuta', 150, 30, V, 'the border-road checkpoint', 'Two traders missing on the border road', 'The resident reports that two traders travelling by motorcycle did not arrive. Their motorcycle was found on the road. Nobody has called the family.'],
  ['theft', 'Pipeline', 162, 60, N, 'Lakeside Car Wash', 'Car battery removed at night', 'The resident reports that the battery of a parked car was removed overnight. Two neighbours lost theirs in the same week.'],
  ['robbery', 'Oloje', 178, 15, V, 'Unity Cold Store', 'Women robbed on the way to market', 'The resident reports that three women were robbed of cash before dawn on their way to market. Two men with sticks blocked the road.', 'Wọ́n ja àwọn obìnrin mẹ́ta lólè ní òwúrọ̀ kùtùkùtù ní Oloje.'],
  ['assault', 'Lafiagi', 195, 120, V, 'the rice depot', 'Labourer hit with a stick', 'The resident reports that a labourer was hit with a stick during a pay argument. He was treated at a health centre.'],
  ['other', 'Malete', 210, 90, N, 'Campus Gate kiosk row', 'Kiosk set on fire', 'The resident reports that an empty kiosk was set on fire at night. Neighbours put the fire out. Nobody was hurt.'],
  ['theft', 'Afon', 226, 400, V, 'the yam store', 'Yams stolen from a store', 'The resident reports that about sixty tubers of yam were taken from a farm store. There were tyre marks at the gate.'],
  ['robbery', 'Post Office', 245, 20, V, 'Harmony Plaza', 'Bag snatched from a moving tricycle', 'The resident reports that a bag was snatched from a passenger in a tricycle by a man on foot. It held a phone and an ID card.'],
  ['suspicious_activity', 'Ajase Ipo', 262, 30, N, 'the railway crossing', 'Roadblock by men out of uniform', 'The resident reports that five men not in uniform set up a log across the road and asked drivers for money.'],
  ['kidnapping', 'Owu Isin', 288, 45, V, 'the waterfall track', 'Schoolteacher reported missing', 'The resident reports that a teacher did not return from a walk to the farm. A neighbour heard shouting near the track.'],
  ['theft', 'Agbo Oba', 305, 35, V, 'Bright Star Salon', 'Break-in at a hair salon', 'The resident reports that a salon was broken into through the roof. Two dryers and a television were taken.'],
  ['assault', 'Oke Oyi', 330, 60, N, 'the football field', 'Teenager hurt after a match', 'The resident reports that a teenager was kicked by several boys after a football match. He has a hurt knee.'],
  ['robbery', 'Erin Ile', 352, 25, V, 'Sunbeam Petrol Station', 'Petrol station attendants robbed', 'The resident reports that four men robbed two attendants of the evening\'s cash. One man carried a gun. No shots were fired.'],
  ['theft', 'Araromi Opin', 380, 200, N, 'the health post', 'Solar panel stolen from a health post', 'The resident reports that a solar panel was taken from the roof of a health post. The vaccine fridge is no longer working.'],
  ['suspicious_activity', 'Danialu', 405, 40, V, 'New Dawn Estate', 'Unknown people in an unfinished house', 'The resident reports lights and voices late at night in an unfinished house. Nobody is known to live there.'],
  ['other', 'Sawmill', 433, 75, V, 'the plank market', 'Threatening message sent to traders', 'The resident reports that several traders received a text message asking for money and threatening their shops.'],
  ['robbery', 'Idofian', 470, 30, V, 'the research farm junction', 'Travellers robbed at a bad spot in the road', 'The resident reports that two cars were stopped where the road is broken. Men with machetes took phones and cash.'],
  ['theft', 'Shonga', 505, 600, V, 'the irrigation canal', 'Water pump stolen from a farm', 'The resident reports that a petrol water pump was taken from the canal bank. It had been chained to a post.'],
  ['assault', 'Idofin', 540, 150, N, 'the palm oil press', 'Two brothers injured in a land dispute', 'The resident reports that two brothers were attacked by neighbours over a farm boundary. One has a cut hand.'],
  ['kidnapping', 'Kosubosu', 590, 60, V, 'the cattle market road', 'Herder taken at night', 'The resident reports that a herder was taken from his camp at night. His family received a call asking for money.'],
  ['theft', 'Basin', 640, 45, V, 'Rosewood Villas', 'Side mirrors taken from parked cars', 'The resident reports that the side mirrors of five cars were removed in one night on the same street.'],
];

// Repeatable scatter, so pins in one area do not sit on top of each other.
let x = 7;
const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647) * 2 - 1;

const seed = ROWS.map(([type, area, hoursAgo, reportedAfterMin, verified, landmark, headline, summary, yoruba], i) => {
  const p = findArea(area);
  if (!p) throw new Error(`Unknown area: ${area}`);
  const shape = lgaShapes.features.find((f) => f.properties.lga === p.lga);
  const spread = p.lga.startsWith('Ilorin') ? 0.004 : 0.012;
  let lat, lon;
  do { lat = p.lat + rand() * spread; lon = p.lon + rand() * spread; } while (!pointInFeature([lon, lat], shape));
  return {
    id: `S-${String(i + 1).padStart(2, '0')}`, type, confidence: 'high', area, lga: p.lga,
    lat: +lat.toFixed(5), lon: +lon.toFixed(5), precision: 'area', landmark, headline, summary,
    original: yoruba ?? null, lang: yoruba ? 'yo' : 'en', source: yoruba || i % 3 === 0 ? 'voice' : 'text',
    hoursAgo, reportedAfterMin, verifiedAt: verified ? 'seed' : null,
  };
});

writeFileSync(new URL('../data/seed.json', import.meta.url), JSON.stringify(seed, null, 1));
const count = (k) => Object.entries(Object.groupBy(seed, (r) => r[k])).map(([n, v]) => `${n} ${v.length}`).join(', ');
console.log(`${seed.length} reports\nBy type: ${count('type')}\nBy LGA: ${count('lga')}`);
