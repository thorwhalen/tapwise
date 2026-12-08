/**
 * The built-in lessons, in teaching order: touching first, then getting back, then the kinds of
 * navigation (tabs, menus), then going home, then practice lessons that revisit those skills in
 * new places, then a mixed challenge.
 */
import type { Lesson } from './schema';

export const LESSONS: readonly Lesson[] = Object.freeze([
  {
    id: 'tap',
    title: 'Tap to open',
    summary: 'Touch once, lightly, to open things.',
    exercises: [
      {
        start: { app: null },
        steps: [
          {
            say: 'Tap the green Messages icon to open the app.',
            goal: { kind: 'at', app: 'messages', screen: 'inbox' },
            hints: [
              'Tapping means touching the screen once, lightly, and lifting your finger straight away.',
              'The Messages icon is green, with a speech bubble on it.',
            ],
          },
          {
            say: 'Now tap Sam to read the message from Sam.',
            goal: { kind: 'at', app: 'messages', screen: 'chat-sam' },
            hints: ['Each line of the list is one conversation. Tap anywhere on the line that says Sam.'],
          },
        ],
      },
    ],
  },
  {
    id: 'back-button',
    title: 'Go back',
    summary: 'Find the Back button and return to where you were.',
    exercises: [
      {
        start: { app: 'messages', stack: ['inbox', 'chat-sam'] },
        steps: [
          {
            say: 'Go back to the list of messages.',
            goal: { kind: 'at', app: 'messages', screen: 'inbox' },
            hints: [
              {
                ios: 'At the top left there is a small arrow ‹ followed by the word Messages. That is the Back button.',
                android: 'At the top left there is an arrow pointing left ←. That is the Back button.',
              },
            ],
          },
        ],
      },
      {
        start: { app: 'messages', stack: ['inbox'] },
        steps: [
          {
            say: 'Open the message from Robin.',
            goal: { kind: 'at', app: 'messages', screen: 'chat-robin' },
            hints: ['Tap the line that says Robin.'],
          },
          {
            say: 'Now go back to the list.',
            goal: { kind: 'at', app: 'messages', screen: 'inbox' },
            hints: ['The Back button is at the top left.'],
          },
        ],
      },
    ],
  },
  {
    id: 'back-swipe',
    title: {
      ios: 'Go back with no Back button',
      android: 'Go back with no Back button',
      buttons: 'Go back with the phone\'s own Back button',
    },
    summary: {
      ios: 'Slide in from the edge when there is no button.',
      android: 'Slide in from the edge when there is no button.',
      buttons: 'Use the Back button at the bottom when the screen has none.',
    },
    exercises: [
      {
        start: { app: 'photos', stack: ['albums', 'holiday'] },
        steps: [
          {
            say: 'Go back to the albums: {backSwipe}.',
            goal: { kind: 'at', app: 'photos', screen: 'albums' },
            hints: [
              'This photo has no Back button on the screen.',
              {
                ios: 'Start right at the edge of the practice phone, not in the middle.',
                android: 'Start right at the edge of the practice phone, not in the middle.',
                buttons: 'The phone has its own Back button, at the very bottom, below the app.',
              },
              {
                ios: 'Keep your finger on the glass while you slide, and lift it after the middle.',
                android: 'Keep your finger on the glass while you slide, and lift it after the middle.',
                buttons: 'It is the triangle pointing left ◀, at the bottom left.',
              },
            ],
          },
        ],
      },
      {
        start: { app: 'photos', stack: ['albums'] },
        steps: [
          {
            say: 'Open the Garden album.',
            goal: { kind: 'at', app: 'photos', screen: 'garden-photo' },
            hints: ['Tap the line that says Garden.'],
          },
          {
            say: { ios: 'Now go back to the albums, without a button.', android: 'Now go back to the albums, without a button.', buttons: 'Now go back to the albums, with the Back button at the bottom.' },
            goal: { kind: 'at', app: 'photos', screen: 'albums' },
            hints: ['As before: {backSwipe}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'swipe',
    title: 'Swipe through photos',
    summary: 'Slide your finger sideways to see the next picture.',
    exercises: [
      {
        start: { app: 'photos', stack: ['albums', 'holiday'] },
        steps: [
          {
            say: 'See the next photo: put your finger on the photo and slide it to the left.',
            goal: { kind: 'photo', strip: 'holiday', index: 1 },
            hints: ['Like turning the page of a book: touch the photo and push it to the left.'],
          },
          {
            say: 'Swipe left once more to see the last photo.',
            goal: { kind: 'photo', strip: 'holiday', index: 2 },
            hints: ['Start in the middle of the photo, slide left, then lift your finger.'],
          },
          {
            say: 'Now slide the other way, to the right, until you see the beach again.',
            goal: { kind: 'photo', strip: 'holiday', index: 0 },
            hints: ['Each slide to the right shows the photo before. It takes two.'],
          },
        ],
      },
    ],
  },
  {
    id: 'double-tap',
    title: 'Double tap',
    summary: 'Two quick taps in the same place.',
    exercises: [
      {
        start: { app: 'photos', stack: ['albums', 'garden-photo'] },
        steps: [
          {
            say: 'Double tap the roses to like the photo: tap twice, quickly, in the same place.',
            goal: { kind: 'liked', photo: 'roses' },
            hints: ['Two quick taps, like knocking twice on a door.', 'Keep your finger over the same spot for both taps.'],
          },
        ],
      },
    ],
  },
  {
    id: 'scroll',
    title: 'Scroll a long list',
    summary: 'Slide up to see what is below the screen.',
    exercises: [
      {
        start: { app: 'contacts', stack: ['all'] },
        steps: [
          {
            say: 'Find Zoe in the contacts and tap the name. The list is longer than the screen.',
            goal: { kind: 'at', app: 'contacts', screen: 'contact-zoe' },
            hints: [
              'To see further down, put your finger on the list and slide it up. The list follows your finger.',
              'The names are in alphabetical order. Zoe is at the very end.',
            ],
          },
          {
            say: 'Now go back to the list.',
            goal: { kind: 'at', app: 'contacts', screen: 'all' },
            hints: [
              {
                ios: 'The Back button is at the top left. Sliding in from the left edge works too.',
                android: 'The Back button is at the top left. Sliding in from the left edge works too.',
                buttons: 'The Back button is at the top left. The one at the bottom of the phone works too.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'bottom-tabs',
    title: 'Tabs at the bottom',
    summary: 'A row of buttons along the bottom switches between parts of an app.',
    exercises: [
      {
        start: { app: 'music', stack: ['listen'] },
        steps: [
          {
            say: {
              ios: 'The buttons along the bottom are called tabs. Tap Search to go to the search page.',
              android: 'The buttons along the bottom are called tabs. Tap Search to go to the search page.',
              buttons: 'The buttons along the bottom of the app are called tabs. Tap Search to go to the search page.',
            },
            goal: { kind: 'at', app: 'music', screen: 'search' },
            hints: [
              {
                ios: 'Look at the very bottom of the practice phone: Listen, Search, Library.',
                android: 'Look at the very bottom of the practice phone: Listen, Search, Library.',
                buttons: 'Look just above the phone\'s own buttons: Listen, Search, Library.',
              },
            ],
          },
          {
            say: 'Now go to your Library.',
            goal: { kind: 'at', app: 'music', screen: 'library' },
            hints: ['Library is the last tab at the bottom.'],
          },
          {
            say: 'Open Radio.',
            goal: { kind: 'at', app: 'music', screen: 'radio' },
            hints: ['Radio is a line in the Library list.'],
          },
          {
            say: 'Go back to Listen, where you started.',
            goal: { kind: 'at', app: 'music', screen: 'listen' },
            hints: ['The tabs stay at the bottom wherever you are. Tap Listen.'],
          },
        ],
      },
    ],
  },
  {
    id: 'top-tabs',
    title: 'Tabs at the top',
    summary: 'Some apps put their tabs along the top instead.',
    exercises: [
      {
        start: { app: 'news', stack: ['top'] },
        steps: [
          {
            say: 'This app has tabs along the top. Open the Sport section.',
            goal: { kind: 'at', app: 'news', screen: 'sport' },
            hints: ['Under the title there is a row of words: Top, Sport, Weather. Tap Sport.'],
          },
          {
            say: 'Now open Weather.',
            goal: { kind: 'at', app: 'news', screen: 'weather' },
            hints: ['Weather is in the same row, at the top.'],
          },
          {
            say: 'Back to the headlines: tap Top.',
            goal: { kind: 'at', app: 'news', screen: 'top' },
            hints: ['Top is the first word in the row of tabs.'],
          },
        ],
      },
    ],
  },
  {
    id: 'side-tabs',
    title: 'Tabs on the side',
    summary: 'Tabs can also run down the side of the screen.',
    exercises: [
      {
        start: { app: 'recipes', stack: ['soups'] },
        steps: [
          {
            say: 'Here the tabs run down the left side. Go to Cakes.',
            goal: { kind: 'at', app: 'recipes', screen: 'cakes' },
            hints: ['Look down the left side of the practice phone: Soups, Salads, Cakes.'],
          },
          {
            say: 'Now go to Salads.',
            goal: { kind: 'at', app: 'recipes', screen: 'salads' },
            hints: ['Salads is in the middle of the side tabs.'],
          },
        ],
      },
    ],
  },
  {
    id: 'menu',
    title: 'The menu: three lines',
    summary: 'Three short lines ☰ open a hidden menu.',
    exercises: [
      {
        start: { app: 'news', stack: ['top'] },
        steps: [
          {
            say: 'Three short lines ☰ at the top left open a menu. Open the menu.',
            goal: { kind: 'overlay', overlay: 'drawer' },
            hints: ['The button looks like three short lines stacked up, at the top left. People call it the hamburger.'],
          },
          {
            say: 'Tap Settings in the menu.',
            goal: { kind: 'at', app: 'news', screen: 'news-settings' },
            hints: ['The menu slid in from the left. Settings is one of its lines.'],
          },
          {
            say: 'Go back to the headlines. There is no Back button on the screen: use the menu again.',
            goal: { kind: 'at', app: 'news', screen: 'top' },
            hints: ['Open the menu with the three lines ☰, then tap Headlines.'],
          },
        ],
      },
    ],
  },
  {
    id: 'more',
    title: 'More: three dots',
    summary: 'Three dots hide more choices.',
    exercises: [
      {
        start: { app: 'mail', stack: ['mail-inbox'] },
        steps: [
          {
            say: 'Open the email from the pharmacy.',
            goal: { kind: 'at', app: 'mail', screen: 'mail-pharmacy' },
            hints: ['Tap the line that says Pharmacy.'],
          },
          {
            say: 'Three dots {more} mean "More": more choices are hidden behind them. Find Share.',
            goal: { kind: 'chose', item: 'share' },
            hints: ['The three dots {more} are at the top right. Tap them, then tap Share.'],
          },
          {
            say: 'Now go back to the inbox.',
            goal: { kind: 'at', app: 'mail', screen: 'mail-inbox' },
            hints: ['The Back button is at the top left.'],
          },
        ],
      },
    ],
  },
  {
    id: 'home',
    title: 'Go to the home screen',
    summary: 'Leave any app and see all your apps again.',
    exercises: [
      {
        start: { app: 'music', stack: ['listen'] },
        steps: [
          {
            say: 'Leave this app and go to the home screen: {homeSwipe}.',
            goal: { kind: 'at', app: null },
            hints: [
              {
                ios: 'The home screen is where all the app icons are. There is no Home button on the screen: you slide up from {homeBar}.',
                android: 'The home screen is where all the app icons are. There is no Home button on the screen: you slide up from {homeBar}.',
                buttons: 'The home screen is where all the app icons are. The Home button is in the middle of {homeBar}.',
              },
              {
                ios: 'Start on {homeBar}, at the very bottom, and slide up towards the middle.',
                android: 'Start on {homeBar}, at the very bottom, and slide up towards the middle.',
                buttons: 'Tap the circle in the middle of {homeBar}.',
              },
            ],
          },
          {
            say: 'Open Photos.',
            goal: { kind: 'at', app: 'photos' },
            hints: ['Photos has a picture on an orange icon.'],
          },
          {
            say: 'Go to the home screen again.',
            goal: { kind: 'at', app: null },
            hints: ['To go home: {homeSwipe}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'home-anywhere',
    title: 'Home from anywhere',
    summary: 'The way home works in every app, even with a menu open.',
    exercises: [
      {
        start: { app: 'news', stack: ['top'] },
        steps: [
          {
            say: 'Open the menu with the three lines ☰.',
            goal: { kind: 'overlay', overlay: 'drawer' },
            hints: ['The three lines ☰ are at the top left.'],
          },
          {
            say: 'With the menu still open, go to the home screen: {homeSwipe}.',
            goal: { kind: 'at', app: null },
            hints: ['Even with the menu open, you can go home the usual way.', 'To go home: {homeSwipe}.'],
          },
        ],
      },
      {
        start: { app: 'contacts', stack: ['all'] },
        steps: [
          {
            say: 'You are in Contacts. Go to the home screen.',
            goal: { kind: 'at', app: null },
            hints: ['To go home: {homeSwipe}.'],
          },
          {
            say: 'Open Recipes.',
            goal: { kind: 'at', app: 'recipes' },
            hints: ['Recipes has a chef\'s hat on its icon.'],
          },
          {
            say: 'And home again.',
            goal: { kind: 'at', app: null },
            hints: ['To go home: {homeSwipe}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'back-again',
    title: 'Go back, step by step',
    summary: 'Practise going back from deeper places.',
    exercises: [
      {
        start: { app: 'photos', stack: ['albums', 'holiday'] },
        steps: [
          {
            say: 'Look at the last holiday photo, the sunset.',
            goal: { kind: 'photo', strip: 'holiday', index: 2 },
            hints: ['Start in the middle of the photo and slide it to the left, twice.'],
          },
          {
            say: 'Go back to the albums: {backSwipe}.',
            goal: { kind: 'at', app: 'photos', screen: 'albums' },
            hints: ['This photo has no Back button on the screen.', 'As before: {backSwipe}.'],
          },
        ],
      },
      {
        start: { app: 'messages', stack: ['inbox', 'chat-sam', 'details-sam'] },
        steps: [
          {
            say: 'You are two screens deep, in Sam\'s details. Go back one screen, to the conversation.',
            goal: { kind: 'at', app: 'messages', screen: 'chat-sam' },
            hints: ['Back goes one screen at a time. Use the Back button at the top left, or {backSwipe}.'],
          },
          {
            say: 'Now one more, back to the list of messages.',
            goal: { kind: 'at', app: 'messages', screen: 'inbox' },
            hints: ['Once more, the same way.'],
          },
        ],
      },
    ],
  },
  {
    id: 'more-elsewhere',
    title: 'More menus in other apps',
    summary: 'The three dots appear in many apps, with different choices behind them.',
    exercises: [
      {
        start: { app: 'messages', stack: ['inbox'] },
        steps: [
          {
            say: 'Open the conversation with Sam.',
            goal: { kind: 'at', app: 'messages', screen: 'chat-sam' },
            hints: ['Tap the line that says Sam.'],
          },
          {
            say: 'Mute this conversation. Mute is behind the three dots {more}.',
            goal: { kind: 'chose', item: 'mute' },
            hints: ['Tap the three dots {more} at the top right, then tap Mute.'],
          },
          {
            say: 'Now see Sam\'s details, which are behind the same three dots.',
            goal: { kind: 'at', app: 'messages', screen: 'details-sam' },
            hints: ['Tap the three dots {more} again, then Details.'],
          },
        ],
      },
      {
        start: { app: 'mail', stack: ['mail-inbox', 'mail-pharmacy'] },
        steps: [
          {
            say: 'In this email, tap Print.',
            goal: { kind: 'chose', item: 'print' },
            hints: ['Print is one of the choices behind the three dots {more}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'double-tap-again',
    title: 'Double tap, again',
    summary: 'Like more photos with two quick taps.',
    exercises: [
      {
        start: { app: 'photos', stack: ['albums', 'holiday'] },
        steps: [
          {
            say: 'Like the beach photo: double tap it.',
            goal: { kind: 'liked', photo: 'beach' },
            hints: ['Two quick taps in the same place, like knocking twice on a door.'],
          },
          {
            say: 'Slide to the next photo, the hills, and like it too.',
            goal: { kind: 'liked', photo: 'hills' },
            hints: ['First slide the photo to the left, starting in the middle of it, then double tap it.'],
          },
        ],
      },
    ],
  },
  {
    id: 'find-your-way',
    title: 'Find your way',
    summary: 'Put it all together: get somewhere, then get back.',
    exercises: [
      {
        start: { app: null },
        steps: [
          {
            say: 'Open Mail and find its Settings.',
            goal: { kind: 'at', app: 'mail', screen: 'mail-settings' },
            hints: ['Settings are often in the menu with the three lines ☰.'],
          },
          {
            say: 'Now go back to the home screen.',
            goal: { kind: 'at', app: null },
            hints: ['To go home: {homeSwipe}.'],
          },
        ],
      },
      {
        start: { app: null },
        steps: [
          {
            say: 'Open Messages, open the conversation with Sam, and choose Details from the More menu.',
            goal: { kind: 'at', app: 'messages', screen: 'details-sam' },
            hints: ['One step at a time: Messages, then Sam, then the three dots {more}.'],
          },
          {
            say: 'Go back to the list of messages.',
            goal: { kind: 'at', app: 'messages', screen: 'inbox' },
            hints: ['Go back twice: once to the conversation, once more to the list.'],
          },
        ],
      },
    ],
  },
]);
