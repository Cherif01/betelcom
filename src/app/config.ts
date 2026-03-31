// Environnement de developpement

import { environment } from '../environments/environment';

const netLink: string = 'https://betelcom-rh.com/api/'; // ONLINE - LINK
const localLink: string = 'http://192.168.1.182:9000/api/'; // LOCAL - LINK | PATHE

// Access Geant...
export const BASE_URL = environment.production ? netLink : localLink;
