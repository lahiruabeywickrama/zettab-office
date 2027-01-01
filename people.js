// Team data from https://zettab.io/about and the welcome posters. `seat` is [x, z, facing] of the person's own desk chair.
// facing: 0 = south (+z), PI = north, PI/2 = east, -PI/2 = west.
const PI = Math.PI;
const TEAMS = {
  mgmt: 'Management', dev: 'Software Development', ops: 'DevOps & Cloud',
  ux: 'UI/UX', train: 'Trainee Engineers', mkt: 'Marketing', client: 'Client',
};
const NAVY = 0x1f2a48, CHAR = 0x33373c, BLACK = 0x1d1e22, WHITE = 0xf4f3ef;
const PEOPLE = [
  { id: 'kanishka', name: 'Kanishka Jayasekara', role: 'CEO & Digital Marketing Head', team: 'mgmt', seat: [-16.2, -11, 0],
    look: { skin: 0xc58a63, hair: 'short', beard: 'stubble', top: 'shirt', c: 0x1f7a5c } },
  { id: 'thilanka', name: 'Thilanka Perera', role: 'Director', team: 'mgmt', seat: [-13.4, -11, 0],
    look: { skin: 0xb87a50, hair: 'buzz', beard: 'full', beardC: 0x77736f, top: 'shirt', c: 0x8fa9d0 } },
  { id: 'ranga', name: 'Ranga Welegedara', role: 'DevOps/IT Support Engineer', team: 'ops', seat: [-11, -1, -PI / 2],
    look: { skin: 0x8f5f45, hair: 'spiky', beard: 'goatee', top: 'shirt', c: 0xa9bde0 } },
  { id: 'wishwanath', name: 'Wishwanath Kulathunga', role: 'Development Head', team: 'mgmt', seat: [-10.6, -11, 0],
    look: { skin: 0xa06a48, hair: 'short', beard: 'full', top: 'shirt', c: 0x2f4a40 } },
  { id: 'yashash', name: 'Yashash Theekshana', role: 'Head of DevOps/IT Support', team: 'ops', seat: [-11, 1, -PI / 2],
    look: { skin: 0xc48d6c, hair: 'quiff', beard: 'goatee', top: 'suit', c: BLACK } },
  { id: 'kamal', name: 'Kamal Abeykoon', role: 'UI/UX Head', team: 'ux', seat: [5.9, -11, 0],
    look: { skin: 0xc68a66, hair: 'spiky', beard: 'full', top: 'shirt', c: 0x24242a, chain: 1 } },
  { id: 'chalani', name: 'Chalani Maheshika', role: 'HR & Finance Manager', team: 'mgmt', seat: [-7.8, -11, 0],
    look: { skin: 0xb27c5c, hair: 'long', fem: 1, top: 'blouse', c: 0x5b86a8 } },
  { id: 'ranuka', name: 'Ranuka Sankalpana', role: 'DevOps/IT Support', team: 'ops', seat: [-11, 3, -PI / 2],
    look: { skin: 0xc08a60, hair: 'bald', beard: 'full', glasses: 1, top: 'suit', c: 0x31476b } },
  { id: 'thilina', name: 'Thilina Dhananjaya', role: 'Software Engineer', team: 'dev', seat: [-3, 0, 0],
    look: { skin: 0xb47c55, hair: 'curly', beard: 'goatee', top: 'shirt', c: WHITE, tie: 0x23252b } },
  { id: 'ramishka', name: 'Ramishka Madhushan', role: 'Software Engineer', team: 'dev', seat: [-1, 0, 0],
    look: { skin: 0xb17750, hair: 'spiky', beard: 'full', top: 'suit', c: NAVY, tie: 0x3d9cc4, grin: 1 } },
  { id: 'sajana', name: 'Sajana Nimsara', role: 'Software Engineer', team: 'dev', seat: [1, 0, 0],
    look: { skin: 0xb5764f, hair: 'curly', beard: 'full', top: 'suit', c: 0x1b2238, grin: 1 } },
  { id: 'ravindu', name: 'Ravindu Wickramasinghe', role: 'Software Engineer', team: 'dev', seat: [-3, 3.1, PI],
    look: { skin: 0xc79470, hair: 'quiff', beard: 'full', top: 'suit', c: 0x24386f, tie: 0x1f3f8f } },
  { id: 'saman', name: 'Saman Samarakoon', role: 'Software Engineer', team: 'dev', seat: [-1, 3.1, PI],
    look: { skin: 0xc0875f, hair: 'quiff', hairC: 0x3a2a22, beard: 'goatee', top: 'suit', c: 0x3f4038, tie: 0xf26a21 } },
  { id: 'lahiru', name: 'Lahiru Lakmal', role: 'Software Engineer', team: 'dev', seat: [1, 3.1, PI],
    look: { skin: 0xbd7f58, hair: 'quiff', beard: 'goatee', top: 'suit', c: NAVY } },
  { id: 'ransidu', name: 'Ransindu Subasinghe', role: 'Associate Software Engineer', team: 'dev', seat: [-5, 0, 0],
    look: { skin: 0x8c5838, hair: 'short', beard: 'full', top: 'shirt', c: WHITE } },
  { id: 'nalin', name: 'Nalin Bandara', role: 'Associate Software Engineer', team: 'dev', seat: [-5, 3.1, PI],
    look: { skin: 0xa86f49, hair: 'quiff', beard: 'stubble', top: 'suit', c: CHAR, tie: 0xee4b3e } },
  { id: 'supun', name: 'Supun Kalhara', role: 'Associate Software Engineer', team: 'dev', seat: [3, 0, 0],
    look: { skin: 0xb27a52, hair: 'curly', beard: 'goatee', top: 'suit', c: CHAR, tie: 0xe01f2d } },
  { id: 'duleesha', name: 'Duleesha Madhurangi', role: 'Trainee QA Engineer', team: 'train', seat: [-14, 9.7, PI],
    look: { skin: 0xa56d4b, hair: 'wavy', fem: 1, top: 'shirt', c: 0xd9688c, grin: 1 } },
  { id: 'savinthi', name: 'Savinthi Suchara', role: 'Trainee Marketing Manager', team: 'mkt', seat: [9.1, -11, 0],
    look: { skin: 0xb98260, hair: 'long', fem: 1, top: 'blouse', c: WHITE } },
  { id: 'kaveesha', name: 'Kaveesha Alwis', role: 'Trainee Software Engineer', team: 'train', seat: [-12, 9.7, PI],
    look: { skin: 0xb9835c, hair: 'braids', beard: 'full', top: 'suit', c: BLACK, tie: 0xa83a48 } },
  { id: 'chandupa', name: 'Chandupa Ranawaka', role: 'Associate Software Engineer', team: 'dev', seat: [3, 3.1, PI],
    look: { skin: 0xc08a66, hair: 'quiff', hairC: 0x2a211d, beard: 'full', glasses: 1, glassC: 0xc9d3dc, top: 'suit', c: 0x3b363a, tie: 0xe3202c } },
  { id: 'charuni', name: 'Charuni Herath', role: 'QA Engineer (Intern)', team: 'train', seat: [-13, 6.6, 0],
    look: { skin: 0xa56a48, hair: 'long', fem: 1, top: 'blouse', c: 0xd81e4a, pants: 0x23262e, grin: 1 } },
];
PEOPLE.forEach((p, i) => p.photo = `photos/${String(i).padStart(2, '0')}.jpg`);
// The client is invented.
const CLIENT = { id: 'client', name: 'Daniel Carter', role: 'Client (හිතලු චරිතයක්)', team: 'client', seat: null,
  look: { skin: 0xe6b692, hair: 'short', hairC: 0x9a6a3c, beard: 'stubble', top: 'suit', c: 0x8a6f52, tie: 0x2c5f6b } };

// Short chatter that floats above people, by team
const CHAT = {
  mgmt: ['මේ සතියේ plan එක බලමු', 'Client call එකක් තියෙනවා', 'හොඳට යනවා', 'Budget එක බලන්නම්'],
  dev: ['PR එක review කරන්න පුළුවන්ද?', 'Build එක pass!', 'මේ bug එක හොයාගත්තා', 'Branch එක merge කළා', 'API එක ලෑස්තියි'],
  ops: ['Deploy එක හරි', 'Server ටික okay', 'Backup එක ගත්තා', 'Pipeline එක green'],
  ux: ['මේ flow එක ලේසියි නේද?', 'Prototype එක බලන්න', 'Spacing එක ටිකක් වැඩියි'],
  train: ['මේක මෙහෙමද කරන්නේ?', 'අද අලුත් දෙයක් ඉගෙන ගත්තා', 'Test එක pass වුණා!', 'Demo එකට ලෑස්තියි'],
  mkt: ['Post එක schedule කළා', 'Campaign එක හොඳට යනවා', 'Caption එකක් ඕන'],
  client: ['Looks great!', 'When can we see a demo?', 'I like this direction', 'Can we add one more thing?'],
};
const TEA = ['තේ එකක් ඕනමයි', 'කෝපි සුවඳයි', 'පොඩි break එකක්', 'බිස්කට් තියෙනවද?'];
const MEET = ['Demo එක පෙන්නමු', 'ඊළඟ sprint එක බලමු', 'හොඳ අදහසක්', 'Timeline එක හරිද?', 'මම ඒක බාරගන්නම්'];
// Replies when the player talks to someone
const HELLO = {
  mgmt: 'ආයුබෝවන්! අද වැඩ කොහොමද? මොනවා හරි ඕන නම් කියන්න.',
  dev: 'හෙලෝ! Code එකක් ලියන ගමන්. මොකද වෙන්නේ?',
  ops: 'හෙලෝ! Systems ඔක්කොම හොඳට දුවනවා. ප්‍රශ්නයක්ද?',
  ux: 'හෙලෝ! අලුත් design එකක් හදනවා. බලනවද?',
  train: 'හෙලෝ! අලුත් task එකක් කරනවා. ටිකක් අමාරුයි, ඒත් ලස්සනයි.',
  mkt: 'හෙලෝ! අලුත් campaign එකකට අදහස් හොයනවා.',
  client: 'Hello! Nice office you have here. I am looking forward to the demo.',
};
const DOING = {
  mgmt: 'මේ සතියේ projects ටික plan කරනවා. Team එක හොඳට වැඩ කරගෙන යනවා.',
  dev: 'Feature එකක් ඉවර කරන ගමන්. තව tests ටිකක් ලියන්න තියෙනවා.',
  ops: 'අලුත් release එක deploy කරන්න ලෑස්ති කරනවා. Monitoring එකත් බලනවා.',
  ux: 'User flow එකක් සරල කරනවා. පියවර අඩු වෙන තරමට හොඳයි.',
  train: 'Senior කෙනෙක් දීපු task එකක් කරනවා. ගොඩක් දේවල් ඉගෙන ගන්නවා.',
  mkt: 'Social media posts ටිකක් ලෑස්ති කරනවා. Photo එකක් ගන්නත් ඕන.',
  client: 'I came to see how the product is going. Your team explains things clearly.',
};
