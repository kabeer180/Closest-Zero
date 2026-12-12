import type { City } from '../types/domain';

/**
 * Bundled list of Indian cities with approximate coordinates (2 decimals,
 * about 1 km). Choosing a city from this list needs no network call, so the
 * city name never leaves the phone: only the coordinates go to the weather API.
 */
const RAW: [string, string, number, number][] = [
  // Delhi NCR
  ['Delhi', 'Delhi', 28.61, 77.21],
  ['Noida', 'Uttar Pradesh', 28.54, 77.39],
  ['Greater Noida', 'Uttar Pradesh', 28.47, 77.5],
  ['Ghaziabad', 'Uttar Pradesh', 28.67, 77.45],
  ['Gurugram', 'Haryana', 28.46, 77.03],
  ['Faridabad', 'Haryana', 28.41, 77.32],
  ['Sonipat', 'Haryana', 28.99, 77.02],
  // North
  ['Chandigarh', 'Chandigarh', 30.73, 76.78],
  ['Mohali', 'Punjab', 30.7, 76.72],
  ['Panchkula', 'Haryana', 30.69, 76.86],
  ['Ludhiana', 'Punjab', 30.9, 75.86],
  ['Amritsar', 'Punjab', 31.63, 74.87],
  ['Jalandhar', 'Punjab', 31.33, 75.58],
  ['Patiala', 'Punjab', 30.34, 76.39],
  ['Bathinda', 'Punjab', 30.21, 74.95],
  ['Ambala', 'Haryana', 30.38, 76.78],
  ['Karnal', 'Haryana', 29.69, 76.99],
  ['Panipat', 'Haryana', 29.39, 76.97],
  ['Rohtak', 'Haryana', 28.9, 76.61],
  ['Hisar', 'Haryana', 29.15, 75.72],
  ['Kurukshetra', 'Haryana', 29.97, 76.88],
  ['Dehradun', 'Uttarakhand', 30.32, 78.03],
  ['Haridwar', 'Uttarakhand', 29.95, 78.16],
  ['Roorkee', 'Uttarakhand', 29.85, 77.89],
  ['Rishikesh', 'Uttarakhand', 30.09, 78.27],
  ['Haldwani', 'Uttarakhand', 29.22, 79.51],
  ['Nainital', 'Uttarakhand', 29.38, 79.46],
  ['Shimla', 'Himachal Pradesh', 31.1, 77.17],
  ['Solan', 'Himachal Pradesh', 30.91, 77.1],
  ['Mandi', 'Himachal Pradesh', 31.71, 76.93],
  ['Dharamshala', 'Himachal Pradesh', 32.22, 76.32],
  ['Manali', 'Himachal Pradesh', 32.24, 77.19],
  ['Jammu', 'Jammu and Kashmir', 32.73, 74.86],
  ['Srinagar', 'Jammu and Kashmir', 34.08, 74.8],
  ['Leh', 'Ladakh', 34.15, 77.58],
  // Uttar Pradesh
  ['Lucknow', 'Uttar Pradesh', 26.85, 80.95],
  ['Kanpur', 'Uttar Pradesh', 26.45, 80.33],
  ['Varanasi', 'Uttar Pradesh', 25.32, 82.97],
  ['Prayagraj', 'Uttar Pradesh', 25.44, 81.85],
  ['Agra', 'Uttar Pradesh', 27.18, 78.01],
  ['Meerut', 'Uttar Pradesh', 28.98, 77.71],
  ['Aligarh', 'Uttar Pradesh', 27.88, 78.08],
  ['Mathura', 'Uttar Pradesh', 27.49, 77.67],
  ['Bareilly', 'Uttar Pradesh', 28.37, 79.43],
  ['Moradabad', 'Uttar Pradesh', 28.84, 78.77],
  ['Saharanpur', 'Uttar Pradesh', 29.96, 77.55],
  ['Muzaffarnagar', 'Uttar Pradesh', 29.47, 77.7],
  ['Gorakhpur', 'Uttar Pradesh', 26.76, 83.37],
  ['Jhansi', 'Uttar Pradesh', 25.45, 78.57],
  ['Ayodhya', 'Uttar Pradesh', 26.8, 82.2],
  // Rajasthan
  ['Jaipur', 'Rajasthan', 26.91, 75.79],
  ['Jodhpur', 'Rajasthan', 26.24, 73.02],
  ['Udaipur', 'Rajasthan', 24.59, 73.71],
  ['Kota', 'Rajasthan', 25.21, 75.86],
  ['Ajmer', 'Rajasthan', 26.45, 74.64],
  ['Bikaner', 'Rajasthan', 28.02, 73.31],
  ['Alwar', 'Rajasthan', 27.55, 76.6],
  ['Pilani', 'Rajasthan', 28.37, 75.6],
  // Central
  ['Bhopal', 'Madhya Pradesh', 23.26, 77.41],
  ['Indore', 'Madhya Pradesh', 22.72, 75.86],
  ['Gwalior', 'Madhya Pradesh', 26.22, 78.18],
  ['Jabalpur', 'Madhya Pradesh', 23.18, 79.99],
  ['Ujjain', 'Madhya Pradesh', 23.18, 75.78],
  ['Raipur', 'Chhattisgarh', 21.25, 81.63],
  ['Bhilai', 'Chhattisgarh', 21.21, 81.38],
  ['Bilaspur', 'Chhattisgarh', 22.08, 82.15],
  // East
  ['Kolkata', 'West Bengal', 22.57, 88.36],
  ['Siliguri', 'West Bengal', 26.73, 88.4],
  ['Durgapur', 'West Bengal', 23.52, 87.31],
  ['Kharagpur', 'West Bengal', 22.35, 87.23],
  ['Patna', 'Bihar', 25.59, 85.14],
  ['Gaya', 'Bihar', 24.79, 85.0],
  ['Bhagalpur', 'Bihar', 25.24, 86.97],
  ['Muzaffarpur', 'Bihar', 26.12, 85.39],
  ['Ranchi', 'Jharkhand', 23.34, 85.31],
  ['Jamshedpur', 'Jharkhand', 22.8, 86.2],
  ['Dhanbad', 'Jharkhand', 23.8, 86.43],
  ['Bhubaneswar', 'Odisha', 20.3, 85.82],
  ['Cuttack', 'Odisha', 20.46, 85.88],
  ['Rourkela', 'Odisha', 22.26, 84.85],
  ['Puri', 'Odisha', 19.81, 85.83],
  // North-east
  ['Guwahati', 'Assam', 26.14, 91.74],
  ['Dibrugarh', 'Assam', 27.47, 94.91],
  ['Jorhat', 'Assam', 26.75, 94.2],
  ['Silchar', 'Assam', 24.83, 92.78],
  ['Shillong', 'Meghalaya', 25.58, 91.89],
  ['Imphal', 'Manipur', 24.82, 93.94],
  ['Aizawl', 'Mizoram', 23.73, 92.72],
  ['Kohima', 'Nagaland', 25.67, 94.11],
  ['Dimapur', 'Nagaland', 25.91, 93.73],
  ['Itanagar', 'Arunachal Pradesh', 27.08, 93.61],
  ['Agartala', 'Tripura', 23.83, 91.28],
  ['Gangtok', 'Sikkim', 27.33, 88.61],
  // West
  ['Mumbai', 'Maharashtra', 19.08, 72.88],
  ['Navi Mumbai', 'Maharashtra', 19.03, 73.03],
  ['Thane', 'Maharashtra', 19.22, 72.98],
  ['Pune', 'Maharashtra', 18.52, 73.86],
  ['Nagpur', 'Maharashtra', 21.15, 79.09],
  ['Nashik', 'Maharashtra', 20.0, 73.79],
  ['Chhatrapati Sambhajinagar', 'Maharashtra', 19.88, 75.34],
  ['Kolhapur', 'Maharashtra', 16.7, 74.24],
  ['Solapur', 'Maharashtra', 17.66, 75.91],
  ['Sangli', 'Maharashtra', 16.85, 74.58],
  ['Amravati', 'Maharashtra', 20.93, 77.75],
  ['Ahmedabad', 'Gujarat', 23.02, 72.57],
  ['Gandhinagar', 'Gujarat', 23.22, 72.65],
  ['Surat', 'Gujarat', 21.17, 72.83],
  ['Vadodara', 'Gujarat', 22.31, 73.18],
  ['Rajkot', 'Gujarat', 22.3, 70.8],
  ['Anand', 'Gujarat', 22.56, 72.95],
  ['Panaji', 'Goa', 15.49, 73.83],
  ['Margao', 'Goa', 15.27, 73.96],
  // South
  ['Bengaluru', 'Karnataka', 12.97, 77.59],
  ['Mysuru', 'Karnataka', 12.3, 76.64],
  ['Mangaluru', 'Karnataka', 12.91, 74.86],
  ['Manipal', 'Karnataka', 13.35, 74.79],
  ['Hubballi', 'Karnataka', 15.36, 75.12],
  ['Belagavi', 'Karnataka', 15.85, 74.5],
  ['Davanagere', 'Karnataka', 14.46, 75.92],
  ['Kalaburagi', 'Karnataka', 17.33, 76.83],
  ['Chennai', 'Tamil Nadu', 13.08, 80.27],
  ['Coimbatore', 'Tamil Nadu', 11.02, 76.96],
  ['Madurai', 'Tamil Nadu', 9.93, 78.12],
  ['Tiruchirappalli', 'Tamil Nadu', 10.79, 78.7],
  ['Vellore', 'Tamil Nadu', 12.92, 79.13],
  ['Salem', 'Tamil Nadu', 11.66, 78.15],
  ['Ooty', 'Tamil Nadu', 11.41, 76.7],
  ['Kanyakumari', 'Tamil Nadu', 8.08, 77.54],
  ['Hyderabad', 'Telangana', 17.39, 78.49],
  ['Warangal', 'Telangana', 17.97, 79.59],
  ['Visakhapatnam', 'Andhra Pradesh', 17.69, 83.22],
  ['Vijayawada', 'Andhra Pradesh', 16.51, 80.65],
  ['Guntur', 'Andhra Pradesh', 16.31, 80.44],
  ['Tirupati', 'Andhra Pradesh', 13.63, 79.42],
  ['Nellore', 'Andhra Pradesh', 14.44, 79.99],
  ['Kakinada', 'Andhra Pradesh', 16.99, 82.25],
  ['Kurnool', 'Andhra Pradesh', 15.83, 78.04],
  ['Thiruvananthapuram', 'Kerala', 8.52, 76.94],
  ['Kochi', 'Kerala', 9.93, 76.27],
  ['Kozhikode', 'Kerala', 11.26, 75.78],
  ['Thrissur', 'Kerala', 10.53, 76.21],
  ['Kannur', 'Kerala', 11.87, 75.37],
  ['Kollam', 'Kerala', 8.89, 76.61],
  ['Puducherry', 'Puducherry', 11.94, 79.81],
  ['Port Blair', 'Andaman and Nicobar Islands', 11.62, 92.73],
];

export const CITIES: City[] = RAW.map(([name, state, lat, lon]) => ({ name, state, lat, lon }));

export function searchCities(query: string, limit = 8): City[] {
  const q = query.trim().toLowerCase();
  if (!q) return CITIES.slice(0, limit);
  const starts = CITIES.filter((c) => c.name.toLowerCase().startsWith(q));
  const contains = CITIES.filter(
    (c) => !c.name.toLowerCase().startsWith(q) && (c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)),
  );
  return [...starts, ...contains].slice(0, limit);
}

/** Nearest bundled city to a GPS position, for the "use my location" button. */
export function nearestCity(lat: number, lon: number): City {
  let best = CITIES[0]!;
  let bestD = Infinity;
  for (const c of CITIES) {
    const d = (c.lat - lat) ** 2 + ((c.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
