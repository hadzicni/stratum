/** A small selection for page icons. Any other emoji can be typed. */
const EMOJI = `
📄 page document file|📝 note memo write|📌 pin|📎 clip|📚 books library|📖 book read|📒 notebook|📓 journal diary|🗂️ folder dividers|🗃️ archive box|📁 folder|📰 news|✏️ pencil write|🖊️ pen|📐 ruler design|🔖 bookmark|🏷️ label tag|📅 calendar date|🗓️ calendar plan|⏰ alarm clock time|⏳ hourglass time|✅ done check|☑️ check|🎯 goal target|🏁 finish goal|🚩 flag|💡 idea light|🧠 brain think|❓ question|❗ important|⭐ star favorite|🌟 star|🔥 fire hot|✨ sparkles new|🎉 party celebrate|🎁 gift present|🏆 trophy win|
💼 work briefcase job|🏢 office company|💻 laptop computer|🖥️ desktop computer|📱 phone mobile|⌨️ keyboard|🖨️ printer|📊 chart report|📈 growth chart|📉 decline chart|🧾 receipt invoice|💰 money finance|💳 card payment|🏦 bank finance|🪙 coin money|✉️ mail letter|📬 mailbox|📣 announcement marketing|🤝 deal meeting|👥 people team|👤 person contact|🗣️ talk speak|⚙️ settings gear|🛠️ tools build|🔧 wrench repair|🔨 hammer build|🔑 key access|🔒 lock private|🧪 experiment test|🔬 science research|🧬 biology|🧮 math|🚀 rocket launch|🐛 bug|📦 package box|🧩 puzzle|🗺️ map plan|
🏠 home house|🛋️ sofa living|🛏️ bed sleep|🚿 shower bath|🧹 clean broom|🧺 laundry|🪴 plant pot|🌱 sprout garden|🌿 herb|🌳 tree|🌲 forest tree|🌵 cactus|🌻 sunflower|🌷 tulip flower|🍂 autumn leaves|🪨 rock stone|⛰️ mountain|🏔️ mountain snow|🏕️ camping|🏖️ beach|🌊 sea wave|🌋 volcano|🌍 earth world|🌙 moon night|☀️ sun|🌤️ weather|🌧️ rain|❄️ snow winter|🌈 rainbow|
🍎 apple fruit|🍋 lemon|🍓 strawberry|🥕 carrot vegetable|🍞 bread bake|🧀 cheese|🍳 cook egg|🍝 pasta|🍕 pizza|🍜 noodles soup|🍰 cake|☕ coffee|🍵 tea|🍷 wine|🍽️ meal restaurant|🛒 shopping groceries|
🚲 bike|🚗 car|🚆 train|✈️ plane travel flight|🚢 ship|🧳 luggage travel|🎒 backpack school|🎓 study graduate|🏫 school|🏋️ gym training|🏃 run sport|🧘 yoga calm|⚽ football|🎾 tennis|🏊 swim|🥾 hike|🎨 art paint|🎵 music|🎸 guitar|🎹 piano|🎬 film movie|📷 camera photo|🎮 game|🎲 dice game|♟️ chess|
❤️ heart love|💙 heart blue|👶 baby|👨‍👩‍👧 family|🐶 dog|🐱 cat|🐦 bird|🐟 fish|🐝 bee|🦊 fox|🐢 turtle|🩺 doctor health|💊 medicine|🦷 tooth dentist|👓 glasses|👕 clothes|💍 ring wedding|🎂 birthday cake|🎄 christmas|🕯️ candle
`;

export const PAGE_EMOJI = EMOJI.split("|")
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => {
    const [emoji, ...words] = entry.split(" ");
    return { emoji, name: words.join(" ") };
  });
