/**
 * The apps on the practice phone. Each one is small and shows one or two navigation patterns the
 * way real apps do: Messages (a list, a conversation, a back button), Photos (swiping, double tap,
 * a full-screen view with no back button), Contacts (a long list to scroll), Music (tabs at the
 * bottom), News (tabs at the top and a "three lines" menu), Mail (a side menu and a "three dots"
 * menu), Recipes (tabs on the side).
 *
 * Names and content are invented and neutral.
 */
import type { App } from './schema';

const messages: App = {
  id: 'messages',
  name: 'Messages',
  icon: 'chat',
  colour: '#2e7d32',
  start: 'inbox',
  screens: [
    {
      id: 'inbox',
      title: 'Messages',
      body: [
        { kind: 'row', label: 'Sam', sub: 'See you on Sunday!', to: 'chat-sam' },
        { kind: 'row', label: 'Robin', sub: 'The photos are lovely', to: 'chat-robin' },
        { kind: 'row', label: 'Garden club', sub: 'Meeting moved to 3 pm', to: 'chat-club' },
      ],
    },
    {
      id: 'chat-sam',
      title: 'Sam',
      more: [
        { id: 'call', label: 'Call' },
        { id: 'mute', label: 'Mute' },
        { id: 'details', label: 'Details', screen: 'details-sam' },
      ],
      body: [
        { kind: 'text', text: 'Sam: Are you coming to lunch?' },
        { kind: 'text', text: 'You: Yes, gladly.' },
        { kind: 'text', text: 'Sam: See you on Sunday!' },
      ],
    },
    {
      id: 'details-sam',
      title: 'Details',
      body: [{ kind: 'text', text: 'Sam · mobile 555 0101' }],
    },
    {
      id: 'chat-robin',
      title: 'Robin',
      body: [{ kind: 'text', text: 'Robin: The photos are lovely.' }],
    },
    {
      id: 'chat-club',
      title: 'Garden club',
      body: [{ kind: 'text', text: 'Garden club: The meeting moved to 3 pm.' }],
    },
  ],
};

const photos: App = {
  id: 'photos',
  name: 'Photos',
  icon: 'image',
  colour: '#b45309',
  start: 'albums',
  screens: [
    {
      id: 'albums',
      title: 'Albums',
      body: [
        { kind: 'row', label: 'Holiday', sub: '3 photos', to: 'holiday' },
        { kind: 'row', label: 'Garden', sub: '1 photo', to: 'garden-photo' },
      ],
    },
    {
      id: 'holiday',
      title: 'Holiday',
      back: 'hidden',
      body: [
        {
          kind: 'photos',
          id: 'holiday',
          photos: [
            { id: 'beach', label: 'Beach', paint: 'linear-gradient(#7cc4e8 55%, #f2d49b 55%)' },
            { id: 'hills', label: 'Hills', paint: 'linear-gradient(#a9d3f0 45%, #6aa84f 45%)' },
            { id: 'sunset', label: 'Sunset', paint: 'linear-gradient(#f6a04d, #b9375e)' },
          ],
        },
      ],
    },
    {
      id: 'garden-photo',
      title: 'Garden',
      back: 'hidden',
      body: [
        {
          kind: 'photos',
          id: 'garden',
          photos: [{ id: 'roses', label: 'Roses', paint: 'radial-gradient(circle at 50% 45%, #d2405a 18%, #5f9e48 19%)' }],
        },
      ],
    },
  ],
};

const NAMES = [
  'Alex', 'Billie', 'Carmen', 'Dana', 'Eli', 'Farah', 'Gus', 'Hana', 'Ivo', 'Jules', 'Kim', 'Lou',
  'Mira', 'Nico', 'Olga', 'Pat', 'Quinn', 'Rosa', 'Sol', 'Tess', 'Uma', 'Vic', 'Wren', 'Yara', 'Zoe',
];

const contacts: App = {
  id: 'contacts',
  name: 'Contacts',
  icon: 'person',
  colour: '#5b5fc7',
  start: 'all',
  screens: [
    {
      id: 'all',
      title: 'Contacts',
      body: NAMES.map((n) => ({ kind: 'row' as const, label: n, to: `contact-${n.toLowerCase()}` })),
    },
    ...NAMES.map((n) => ({
      id: `contact-${n.toLowerCase()}`,
      title: n,
      body: [{ kind: 'text' as const, text: `${n} · mobile 555 01${String(NAMES.indexOf(n)).padStart(2, '0')}` }],
    })),
  ],
};

const music: App = {
  id: 'music',
  name: 'Music',
  icon: 'music',
  colour: '#c2185b',
  start: 'listen',
  tabBar: {
    position: 'bottom',
    tabs: [
      { label: 'Listen', screen: 'listen', icon: 'music' },
      { label: 'Search', screen: 'search', icon: 'search' },
      { label: 'Library', screen: 'library', icon: 'library' },
    ],
  },
  screens: [
    { id: 'listen', title: 'Listen', body: [{ kind: 'text', text: 'Morning piano' }, { kind: 'text', text: 'Calm guitar' }] },
    { id: 'search', title: 'Search', body: [{ kind: 'text', text: 'Type a song, a singer or a radio station.' }] },
    {
      id: 'library',
      title: 'Library',
      body: [
        { kind: 'row', label: 'Favourite songs', sub: '12 songs', to: 'favourites' },
        { kind: 'row', label: 'Radio', sub: '3 stations', to: 'radio' },
      ],
    },
    { id: 'favourites', title: 'Favourite songs', body: [{ kind: 'text', text: 'Moon River · Blue Moon · Summertime' }] },
    { id: 'radio', title: 'Radio', body: [{ kind: 'text', text: 'Classic FM · Jazz · News' }] },
  ],
};

const news: App = {
  id: 'news',
  name: 'News',
  icon: 'newspaper',
  colour: '#37474f',
  start: 'top',
  topTabs: {
    sections: [
      { label: 'Top', screen: 'top' },
      { label: 'Sport', screen: 'sport' },
      { label: 'Weather', screen: 'weather' },
    ],
  },
  drawer: [
    { label: 'Headlines', screen: 'top', icon: 'home' },
    { label: 'Saved', screen: 'saved', icon: 'bookmark' },
    { label: 'Settings', screen: 'news-settings', icon: 'settings' },
    { label: 'Help', screen: 'news-help', icon: 'help' },
  ],
  screens: [
    {
      id: 'top',
      title: 'Headlines',
      menu: true,
      topTabs: 'sections',
      body: [
        { kind: 'row', label: 'New library opens downtown', to: 'story-library' },
        { kind: 'text', text: 'Bus timetable changes next week' },
      ],
    },
    { id: 'sport', title: 'Sport', menu: true, topTabs: 'sections', body: [{ kind: 'text', text: 'Local team wins 2 to 1' }] },
    { id: 'weather', title: 'Weather', menu: true, topTabs: 'sections', body: [{ kind: 'text', text: 'Sunny, 21 degrees' }] },
    { id: 'story-library', title: 'Story', body: [{ kind: 'text', text: 'The new library opens on Monday at 10 am.' }] },
    { id: 'saved', title: 'Saved', menu: true, body: [{ kind: 'text', text: 'Nothing saved yet.' }] },
    { id: 'news-settings', title: 'Settings', menu: true, body: [{ kind: 'text', text: 'Text size · Notifications' }] },
    { id: 'news-help', title: 'Help', menu: true, body: [{ kind: 'text', text: 'Questions and answers' }] },
  ],
};

const mail: App = {
  id: 'mail',
  name: 'Mail',
  icon: 'mail',
  colour: '#1565c0',
  start: 'mail-inbox',
  drawer: [
    { label: 'Inbox', screen: 'mail-inbox', icon: 'mail' },
    { label: 'Sent', screen: 'mail-sent', icon: 'send' },
    { label: 'Settings', screen: 'mail-settings', icon: 'settings' },
  ],
  screens: [
    {
      id: 'mail-inbox',
      title: 'Inbox',
      menu: true,
      body: [
        { kind: 'row', label: 'Pharmacy', sub: 'Your order is ready', to: 'mail-pharmacy' },
        { kind: 'row', label: 'Book club', sub: 'Next month’s book', to: 'mail-book' },
      ],
    },
    {
      id: 'mail-pharmacy',
      title: 'Pharmacy',
      more: [
        { id: 'reply', label: 'Reply' },
        { id: 'forward', label: 'Forward' },
        { id: 'print', label: 'Print' },
        { id: 'share', label: 'Share' },
      ],
      body: [{ kind: 'text', text: 'Hello, your order is ready to collect.' }],
    },
    { id: 'mail-book', title: 'Book club', body: [{ kind: 'text', text: 'Next month we read a mystery.' }] },
    { id: 'mail-sent', title: 'Sent', menu: true, body: [{ kind: 'text', text: 'To Sam: Thank you!' }] },
    { id: 'mail-settings', title: 'Settings', menu: true, body: [{ kind: 'text', text: 'Signature · Notifications' }] },
  ],
};

const recipes: App = {
  id: 'recipes',
  name: 'Recipes',
  icon: 'chef',
  colour: '#6d4c41',
  start: 'soups',
  tabBar: {
    position: 'side',
    tabs: [
      { label: 'Soups', screen: 'soups', icon: 'soup' },
      { label: 'Salads', screen: 'salads', icon: 'leaf' },
      { label: 'Cakes', screen: 'cakes', icon: 'cake' },
    ],
  },
  screens: [
    { id: 'soups', title: 'Soups', body: [{ kind: 'text', text: 'Tomato soup' }, { kind: 'text', text: 'Leek and potato' }] },
    { id: 'salads', title: 'Salads', body: [{ kind: 'text', text: 'Greek salad' }, { kind: 'text', text: 'Potato salad' }] },
    { id: 'cakes', title: 'Cakes', body: [{ kind: 'text', text: 'Apple cake' }, { kind: 'text', text: 'Lemon cake' }] },
  ],
};

export const APPS: readonly App[] = Object.freeze([messages, photos, contacts, music, news, mail, recipes]);
