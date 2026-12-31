/* מילון האנגלית של לשון הקודש — מפתח = המחרוזת העברית המדויקת כפי שהיא מוצגת.
   לא מתורגמים: ערכי המילון, הפירושים, המקורות, הפסוקים ושמות הספרים — הם התוכן. */
window.KLI_LANG_EN = (function () {
  const src = `
לשון הקודש	Leshon HaKodesh
מילים	Words
ספרים	Books
שורשים	Roots
כלים	Tools
נרדפות	Synonyms
לועזיות	Loanwords
מועדפים והיסטוריה	Favorites & history
כללי הדקדוק	Grammar rules
ספרי דקדוק	Grammar books
היסטוריה	History
הגדרות	Settings
אודות	About
חיפוש	Search
נקה	Clear
🔎 גם בפירושים	🔎 In definitions too
חיפוש גם בתוך הפירושים	Search inside the definitions too
הקלידו מילה, ראשי תיבות או שורש…	Word or root…
סמנו מילה בספר, וההסבר יקפוץ אוטומטית. או חפשו כאן.	Select a word in a book and the explanation pops up. Or search here.
שפת ממשק	Interface language
לפי אוצריא (ברירת מחדל)	Follow Otzaria (default)
עברית	Hebrew
ברירת מחדל: לפי אוצריא — התוסף עוקב אחרי שפת האפליקציה	Default: follow Otzaria — the plugin uses the app's language
זיהוי בזמן לימוד	Detection while learning
מילה שמסמנים בספר מזוהה מעצמה	A word you select in a book is detected by itself
אופן הצגה	Display mode
מה קורה כשמילה מזוהה	What happens when a word is detected
הודעה	Pop-up
פתיחת המילון	Open the dictionary
כבוי	Off
אורך ההודעה הקופצת	Pop-up length
הודעה קצרה נעלמת מהר יותר. אוצריא קובעת את זמן ההצגה ואינה מאפשרת לתוסף לשנותו	A short message goes away sooner. Otzaria sets the display time and does not let the plugin change it
קצרה	Short
רגילה	Normal
השמטת ראשי תיבות מההודעה	Skip acronyms in the pop-up
מונע הצפה בערכים כמו א"א	Avoids clutter on entries such as א"א
מקסימום מילים בבחירה	Maximum words in a selection
תצוגה	Display
הצעה לשלוח דיווח קריסה	Offer to send a crash report
כשהתוסף נתקל בשגיאה — אוצריא תציג חלון אישור לשליחת הפרטים למפתח	When the plugin hits an error, Otzaria shows a dialog to approve sending the details to the developer
שורש למילים לועזיות	Root for loanwords
כבוי כברירת מחדל — למילה לועזית אין שורש לפי כללי העברית	Off by default: a loanword has no root under Hebrew rules
שורש למילים ארמיות	Root for Aramaic words
כבוי כברירת מחדל — הזיהוי האוטומטי בנוי לעברית	Off by default: automatic detection is built for Hebrew
שורש לשמות בני אדם	Root for personal names
כבוי כברירת מחדל — לשמות אין שורש; הדליקו להצגת שורש משוער	Off by default: names have no root; turn on to show a suggested root
עמוד הכניסה	Welcome page
בפתיחה מתפריט הכלים (בכניסה מבחירת מילה — מדלגים עליו)	When you open from the tools menu (skipped when you come from a word selection)
מצב קומפקטי	Compact mode
סרגלים, כותרות ואריחים צפופים יותר — למסכים קטנים	Tighter bars, headings and tiles, for small screens
הפירושים בשורות (ברירת מחדל)	Definitions in rows (default)
כל פירוש בשורה והמקור בסופה. כיבוי — אריחים זה ליד זה (#202, #222)	Each definition on its own row with its source at the end. Off: tiles side by side (#202, #222)
גודל גופן	Font size
קטן	Small
רגיל	Regular
גדול	Large
גדול מאוד	Very large
חיפוש בספרי הדקדוק לפי שורש	Search the grammar books by root
כבוי: רק הצורה המדויקת. פועל: גם צורות אחרות של השורש שבמילון (איטי יותר)	Off: the exact form only. On: also other forms of the root that are in the dictionary (slower)
הצעת כתיב מלא / חסר	Suggest full or defective spelling
בערך מוצגות גם צורות בכתיב אחר שקיימות במילון (משל / מושל)	The entry also shows forms in another spelling that are in the dictionary (משל / מושל)
תרגול	Practice
לשונית תרגול (רשות): זיהוי שורש ובניין של מילים מהמילון	Optional practice tab: find the root and binyan of dictionary words
קונקורדנציה בכל הספרייה	Concordance in the whole library
כבוי (ברירת מחדל): מופעים מהתנ"ך בלבד	Off (default): Tanach occurrences only
מיקום סרגל האותיות	Letter bar position
בתצוגת "כל המילים"	In the "All words" view
למעלה	Top
בצד	Side
סרגל האותיות פתוח כברירת מחדל	Letter bar open by default
הנקדן המקומי	Local vocalizer
ניקוד הבחירה בעזרת הנקדן	Vocalize the selection with the vocalizer
כשהתוסף "הנקדן" פועל, המילה מנוקדת לפי המשפט, וכך נבחר הפירוש הנכון (למשל אָשֵׁר / אֲשֶׁר)	When the "Nakdan" plugin runs, the word gets vowel marks from its sentence, so the right definition is chosen (for example אָשֵׁר / אֲשֶׁר)
בודק חיבור…	Checking the connection…
העתקת קישור להורדה	Copy the download link
הנקדן הוא תוסף אוצריא נפרד (באדיבות יוסף שלום בן שטרית) שאינו בחנות; מורידים אותו מהפורום:	Nakdan is a separate Otzaria plugin (courtesy of Yosef Shalom ben Sheetrit) that is not in the store. Download it from the forum:
סימוני ✓ / ✗ על הגדרות	✓ / ✗ marks on definitions
שליחת סיכום הסימונים למפתחים מדי פעם	Send a summary of the marks to the developers from time to time
פעם בשבוע לכל היותר, כשיש סימונים חדשים (👍 הגדרה טובה / 👎 הגדרה לא מתאימה), מוצע לשלוח את רשימתם כדיווח — באישור שלכם בכל פעם	At most once a week, when there are new marks (👍 good definition / 👎 unsuitable definition), you are offered to send the list as a report, with your approval each time
שליחת הסיכום עכשיו	Send the summary now
הפירושים שהוספתי	Definitions I added
המלצות	Recommendations
קיצורים	Shortcuts
Ctrl+Alt+M על מילה מסומנת פותח את המילון. אפשר לשנות במסך ההגדרות של אוצריא ← קיצורי מקשים. יש גם כפתור בסרגל הקורא.	Ctrl+Alt+M on a selected word opens the dictionary. You can change it in Otzaria settings → Keyboard shortcuts. There is also a button in the reader bar.
סימונים חדשים שטרם נשלחו:	New marks not sent yet:
🟢 הנקדן מחובר	🟢 Vocalizer connected
⚪ הנקדן לא מחובר — המילון פועל כרגיל	⚪ Vocalizer not connected — the dictionary works as usual
הקישור הועתק	Link copied
מה התוסף עושה	What the plugin does
במספרים	In numbers
מקורות	Sources
שימו לב:	Note:
מה חדש	What's new
יומן שינויים	Changelog
בתכנון	Planned
עדכונים	Updates
כל המילים	All words
הצג עוד	Show more
☰ סינון	☰ Filter
✕ סגירת הסינון	✕ Close the filter
מקור המילה	Word source
ראשי תיבות	Acronyms
רק ר"ת	Only acronyms
בלי ר"ת	Without acronyms
מקור ההגדרה	Definition source
תנ"ך: הכל	Tanach: all
נמצאת בתנ"ך	Found in Tanach
לא נמצאת בתנ"ך	Not in Tanach
שמות: הכל	Names: all
שמות בני אדם	Personal names
בלי שמות בני אדם	Without personal names
אפשר לבחור כמה אפשרויות יחד — מוצגות המילים שמתאימות לאחת מהן. לחיצה נוספת מבטלת.	You can choose several options: words that match any of them are shown. Click again to cancel.
המילון (עם פירוש)	Dictionary (with a definition)
האקדמיה ללשון	Academy of the Hebrew Language
מילוג	Milog
ויקימילון	Wiktionary
צורות התנ"ך (התוסף)	Tanach forms (plugin)
כל הנטיות (כ-470 אלף צורות)	All inflections (about 470,000 forms)
בחירת כל האפשרויות בשורה (לחיצה נוספת מנקה)	Select all the options in this row (click again to clear)
בדיקה בספרייה למילים בעמוד	Check the library for the words on this page
חיפוש כל מילה בעמוד בספריית אוצריא	Search each word on this page in the Otzaria library
✓ נמצאה בספרייה · ✗ לא נמצאה (בכתיב זה)	✓ Found in the library · ✗ Not found (in this spelling)
המילה לא נמצאה בספריית אוצריא בכתיב זה.	The word was not found in the Otzaria library in this spelling.
לחיצה על מילה מציגה כאן את הפירוש.	Click a word to see its definition here.
לחיצה על מילה מציגה כאן את הפירוש וכל המידע עליה, בלי לצאת מהרשימה.	Click a word to see its definition and all its details here, without leaving the list.
לחיצה על שורש מציגה כאן את המילים שלו.	Click a root to see its words here.
מילה	Word
הפירוש המתאים ביותר	Best match
פירוש נוסף	More definitions
לועזית	Loanword
מקור	Source
+ לועזית	+ Loanword
+ נרדפות	+ Synonyms
עמודת שפת המקור למילים לועזיות	Source-language column for loanwords
עמודת מילים נרדפות	Synonyms column
אריחים · טבלה · טבלה עם תצוגה מקדימה	Tiles · Table · Table with a preview
מעבר בין מצבי התצוגה: אריחים · טבלה · טבלה עם תצוגה מקדימה בצד	Switch the view: tiles · table · table with a side preview
▤▯ טבלה + תצוגה מקדימה	▤▯ Table + preview
▤ טבלה	▤ Table
▦ אריחים	▦ Tiles
אות:	Letter:
חזרה	Back
→ חזרה	→ Back
כל המילים ←	All words ←
פתיחת הערך המלא ←	Open the full entry ←
הערך המלא ←	Full entry ←
העתק	Copy
העתקה	Copy
הגדרה טובה	Good definition
תיקון או דיווח על הפירוש הזה דווקא	Correct or report this definition
מקור:	Source:
פירושים	Definitions
אנציקלופדיה (המכלול)	Encyclopedia (HaMichlol)
לעזי רש"י	Rashi's glosses
הפירוש המתאים להקשר	Best match for the context
עוד פירושים	More definitions
לא זוהה פירוש יחיד לפי ההקשר, ולכן מוצגים כל הפירושים.	No single definition matched the context, so all the definitions are shown.
מה זה	What is it
בתנ"ך	In Tanach
ניתוח	Analysis
ערך הבסיס	Base entry
אפשר גם	Also possible
אות שימוש ומילה (לפי ההקשר)	Preformative letter and word (by context)
תיקון	Correction
+ הוספת פירוש (נשמר אצלך ונשלח לכולם)	+ Add a definition
דיווח טעות / תיקון שורש	Report an error / correct the root
הפירוש נשמר מיד אצלך ונשלח למפתח להוספה לכולם. לקישור לערך אחר כתבו [[שם הערך]]	The definition is saved for you at once and sent to the developer to add for everyone. To link another entry, write [[entry name]]
שורש	Root
שורש (לפי התיקון שלך)	Root (by your correction)
שורש (מאומת מול ספר השרשים) · בניין משוער	Root (checked against Sefer HaShorashim) · binyan estimated
שורש (נמצא במילון) · בניין משוער	Root (found in the dictionary) · binyan estimated
שורש משוער, לא מאומת	Suggested root, not verified
שורש:	Root:
בדקדוק	in the grammar book
זיהוי השורש והבניין הוא הערכה אוטומטית ועלול לטעות.	Root and binyan detection is automatic and may be wrong.
מילים בבחירה	Words in the selection
דף משולב	Combined page
חפש באוצריא	Search in Otzaria
פסוקים ומפרשים קשורים	Related verses and commentaries
קונקורדנציה לתנ"ך	Tanach concordance
נרדפות	Synonyms
מקור ראשון בספרייה (משוער)	First source in the library (estimated)
גימטריא ↗	Gematria ↗
פרפראות לתנ"ך ↗	Parparaot LaTanach ↗
קורא ZIM ↗	ZIM reader ↗
במילוני הספרייה	In the library dictionaries
ספר השרשים לרד"ק — שורש	Sefer HaShorashim by Radak — root
ספר הבחור	Sefer HaBachur
שבעים המילים (רס"ג)	The Seventy Words (Rasag)
הכרמל (מלבי"ם)	HaCarmel (Malbim)
מילוג ↗	Milog ↗
ויקימילון — הערך ↗	Wiktionary — the entry ↗
ויקימילון (חיפוש) ↗	Wiktionary (search) ↗
ויקיטקסט ↗	Wikisource ↗
האקדמיה ללשון ↗	Academy of the Hebrew Language ↗
חלופות עבריות — האקדמיה ללשון ↗	Hebrew alternatives — Academy of the Hebrew Language ↗
קישורים חיצוניים בלבד, נפתחים בדפדפן ומוסתרים רק כשאוצריא מוגדרת "ללא גישה לאינטרנט". התוכן שם אינו מסונן.	External links only. They open in the browser and are hidden only when Otzaria is set to "no internet access". The content there is not filtered.
שפת המקור	Source language
מאותו שורש	From the same root
כל המילים מהשורש ←	All words from the root ←
מילים דומות	Similar words
מקור: עינים למקרא	Source: Einayim LaMikra
בעינים למקרא	In Einayim LaMikra
לפרטים בעינים למקרא ↗	Details in Einayim LaMikra ↗
נפתח בכרטסת של התוסף "עינים למקרא" (צריך להיות מותקן).	Opens the card in the "Einayim LaMikra" plugin (it must be installed).
אין ערך במילון, אבל יש כרטסת בעינים למקרא.	There is no dictionary entry, but there is a card in Einayim LaMikra.
ספר בשם הזה יש בספריית אוצריא:	There is a book by this name in the Otzaria library:
ביוגרפיה מלאה	Full biography
ביוגרפיות באוצריא ↗	Biographies in Otzaria ↗
מסך הכלים של אוצריא — שם נמצא מסך הביוגרפיות	The Otzaria tools screen holds the biographies screen
ארמית	Aramaic
ארמית — זיהוי משוער	Aramaic — estimated
© כל הזכויות שמורות — לשון הקודש, תוסף לאוצריא · Hadabadra	© All rights reserved — Leshon HaKodesh, an Otzaria plugin · Hadabadra
מילים לועזיות	Loanwords
כל השפות	All languages
פירוש: הכל	Definition: all
עם פירוש	With a definition
בלי פירוש	Without a definition
הרשימה עדיין לא נטענה לגרסה זו.	The list is not loaded for this version yet.
מילים שנכנסו לעברית משפות אחרות ושפת המקור שלהן (ויקימילון). למילים לועזיות אין שורש לפי כללי העברית, ולכן לא מוצג להן שורש.	Words that came into Hebrew from other languages, with their source language (Wiktionary). Loanwords have no root under Hebrew rules, so no root is shown.
מילים נרדפות	Synonyms
נרדפים במאגר	Synonyms in the database
לא נמצאו נרדפים במאגר למילה זו.	No synonyms were found in the database for this word.
ספרי הנרדפות שבספרייה	Synonym books in the library
פתיחת הספר	Open the book
הספרים נפתחים מספריית אוצריא; ספר שלא נמצא — אינו בספרייה שלך.	The books open from the Otzaria library. A book that is not found is not in your library.
הקלידו מילה בשורת החיפוש, או פתחו מילה ובחרו בלשונית זו.	Type a word in the search box, or open a word and choose this tab.
רשימת המילים הנרדפות במאגר	List of the words with synonyms in the database
קבוצות נרדפים בספרי המלבי"ם	Synonym groups in the Malbim books
יאיר אור	Yair Or
ההפניות בהכרמל הן לערכים קרובים, ולפעמים גם להפכים.	The references in HaCarmel point to related entries, and sometimes to opposites.
הועתק מסריקת הספרים, ייתכנו טעויות קריאה — לא אומת.	Copied from a scan of the books; reading errors are possible — not verified.
בהיברובוקס.	on HebrewBooks.
משוב או דיווח כללי	Feedback or a general report
כתבו כאן הצעה, תקלה או הערה…	Write a suggestion, a bug or a comment here…
באג מיידי — התוסף לא נפתח, קורס או נתקע (השאר ייכלל בעדכון השבועי)	Immediate bug: the plugin does not open, crashes or freezes (anything else goes into the weekly update)
שליחה	Send
ביטול	Cancel
תודה! המשוב נשלח	Thank you! The feedback was sent
השליחה נכשלה	Sending failed
לא ניתן לשלוח כרגע.	Cannot send right now.
הדיווח נשלח. תודה!	The report was sent. Thank you!
השליחה בוטלה.	Sending was cancelled.
דיווח על קטע בספר הדקדוק	Report a passage in the grammar book
מה צריך לתקן? (אפשר לציין מקור)	What should be fixed? (you can add a source)
שמירה	Save
שמירה ושליחה	Save and send
אין סימונים חדשים לשליחה.	There are no new marks to send.
לא נמצא.	Not found.
לא נמצא ספר.	Book not found.
לא נפתח ספר.	The book did not open.
טוען את הספר…	Loading the book…
טוען את הספרייה…	Loading the library…
מחפש…	Searching…
מחפש בספרים…	Searching the books…
מנתח…	Analyzing…
מנקד…	Vocalizing…
מחפש באוצריא…	Searching Otzaria…
אוסף מופעים…	Collecting occurrences…
מחפש לפי סדר התקופות…	Searching in order of the periods…
היומן אינו זמין.	The log is not available.
המסמך אינו זמין.	The document is not available.
אחסון ההקלטות אינו זמין בסביבה זו.	Recording storage is not available in this environment.
לא ניתן לטעון את הספרייה (נדרשת אוצריא).	Cannot load the library (Otzaria is required).
לא ניתן לפתוח את עינים למקרא. ודאו שהתוסף מותקן ומופעל.	Cannot open Einayim LaMikra. Make sure the plugin is installed and running.
לא ניתן לפתוח את האתר	Cannot open the site
שמירת ההגדרות נכשלה	Saving the settings failed
כל השורשים ←	All roots ←
שורש נכון:	Correct root:
תיקון שורש (לא חובה):	Root correction (optional):
+ הוספת שורש	+ Add a root
מילים מהשורש	Words from the root
לא נמצא שורש כזה.	No such root was found.
לא נמצאו מילים לשורש הזה.	No words were found for this root.
לדף השורש המלא ←	Full root page ←
קונקורדנציה לשורש	Concordance for the root
קונקורדנציה לכל צורות השורש	Concordance for all the forms of the root
במחלוקת — שורשים חלופיים	In dispute — alternative roots
תיקון השורש / הבניין	Root / binyan correction
הבניינים — בדקדוק	The binyanim — in the grammar book
טבלת נטייה	Inflection table
ניתוח מלא ←	Full analysis ←
ניתוח משפט	Sentence analysis
הצגת שורש לשמות	Show a root for names
אפשר לשנות גם בהגדרות	You can also change this in settings
פתיחת המופע הראשון	Open the first occurrence
שם הספר	Book name
PDF / הדפסה	PDF / print
טקסט (.txt)	Text (.txt)
⬇ ייצוא	⬇ Export
⬇ טקסט	⬇ Text
⬇ ייצוא הניתוח	⬇ Export the analysis
⬇ ייצוא מועדפים	⬇ Export the favorites
⬇ ייצוא ההקלטות	⬇ Export the recordings
⬆ ייבוא ספר	⬆ Import a book
⬆ ייבוא קובץ הקלטות	⬆ Import a recordings file
ייבוא ספר ידני	Import a book manually
הוספת ספר דקדוק מהספרייה	Add a grammar book from the library
הסרת הספר	Remove the book
הוספת הקלטה (קובץ שמע)	Add a recording (audio file)
הוספת הקלטות	Add recordings
מחיקת ההקלטה	Delete the recording
השמעה	Play
השמעת הטעמים	Play the cantillation
השמעת הטעמים לפי העדות	Play the cantillation by tradition
סימניות	Bookmarks
סימנייה	Bookmark
תוכן עניינים	Table of contents
תוכן העניינים	Contents
ניווט בספר	Book navigation
← לספר	← To the book
→ ספרים	→ Books
→ ספרי דקדוק	→ Grammar books
🏠 ספרייה	🏠 Library
☰ תוכן	☰ Contents
הגדלת גופן	Larger font
הקטנת גופן	Smaller font
חיפוש בספר…	Search in the book…
חיפוש כותרת…	Search a title…
סינון מונחים…	Filter the terms…
מפתח מונחים	Term index
מפתח המונחים של הספר	The book's term index
הסבר למפתח (לא חובה)	Explanation for the index (optional)
מובנה בתוסף	Built into the plugin
נפתחו לאחרונה	Recently opened
ספרים שייבאתם	Books you imported
ספרים שהוספתם	Books you added
עדיין לא נוספו ספרים.	No books have been added yet.
מועדפים	Favorites
הסר ממועדפים	Remove from favorites
הסרה מהרשימה	Remove from the list
הסרה מהשינון	Remove from practice
הוספת ערך למילה זו	Add an entry for this word
+ הוספת ערך	+ Add an entry
+ הוספת ערך עם השורש	+ Add an entry with the root
הוספת שורש או מילה שחסרים (נשמר אצלך ונשלח למפתח)	Add a missing root or word (saved for you and sent to the developer)
הוספת מילה ופירוש (ואפשר גם תיקון שורש)	Add a word and a definition (and a root correction if you like)
הצעת פירוש חדש	Suggest a new definition
הפירוש (לקישור לערך אחר: [[שם הערך]])	The definition (to link another entry: [[entry name]])
מקור (שם ספר / קישור):	Source (book name / link):
אפשר לתקן או להוסיף פירוש בכפתור "+ הוספת פירוש".	You can correct or add a definition with the "+ Add definition" button.
פירוש קצר	Short definition
(משוער)	(estimated)
נוצר אוטומטית — עלול לטעות.	Created automatically — may be wrong.
אפשרות נוספת — צורת נסמך	Another option — construct form
כתיב מלא / חסר / ר"ת / בלי אותיות שימוש	Full or defective spelling, acronym, without preformative letters
במילון	In the dictionary
הפירוש שלך נוסף בנוסף לערכים שבמילון	Your definition was added on top of the dictionary entries
לא נמצאו מילים לא נפוצות.	No rare words were found.
לא נמצאו מופעים, או שהחיפוש אינו זמין כרגע.	No occurrences were found, or search is not available now.
לא נמצאו תוצאות, או שהחיפוש אינו זמין כרגע.	No results were found, or search is not available now.
לא זוהה — אין ערך במילון (בדקו כתיב או ניקוד)	Not identified — no dictionary entry (check the spelling or the vowel marks)
לא זוהתה במילון	Not found in the dictionary
אין ערך במאגר. אפשר לחפש במקורות אחרים, או להוסיף ערך בעצמך:	No entry in the database. You can search other sources, or add an entry yourself:
אין פירוש במילון למילה זו.	There is no dictionary definition for this word.
לא נמצא פירוש במילון.	No dictionary definition was found.
אין פירוט נוסף.	No further details.
פירוש לדוגמה	Sample definition
הגדרה כפולה	Duplicate definition
הגדרה שגויה או לא מדויקת	Wrong or inaccurate definition
תוכן לא ראוי	Unfit content
ערך או הגדרה לא מילוניים	Entry or definition that is not lexical
הערך בתוסף ״אנצ׳ תורנית״	The entry in the "Torah Encyclopedia" plugin
לא להציג שוב	Do not show again
הגרסאות בגיטהאב ↗	Versions on GitHub ↗
חנות התוספים ↗	Plugin store ↗
חנות התוספים של אוצריא	The Otzaria plugin store
הורדת התוסף:	Download the plugin:
רוצים להתנדב לפיתוח?	Want to help with development?
⬇ הורדת המסד	⬇ Download the database
מסד הפירושים להצמדה לספרי התנ"ך באוצריא.	The definitions database, to attach to the Tanach books in Otzaria.
בכל קובץ — קישורי הורדה של התוסף	In each file — the plugin's download links
קוד המקור	Source code
ערכים קשורים	Related entries
קישורים	Links
חיבורים	Links
הצג מפה	Show map
כניסה ←	Enter ←
הכנה לפרק	Prepare the chapter
הכן רשימה	Prepare a list
— או אות —	— or a letter —
הוסיפו צורה לחיפוש…	Add a form to the search…
טעמים	Cantillation
טעם:	Reason:
קרי:	Read as:
כתיב:	Written as:
כתיב וקרי	Written and read
כתיב וקרי — בספר הדקדוק	Written and read — in the grammar book
קרי ולא כתיב:	Read but not written:
כתיב ולא קרי:	Written but not read:
— נקרא ואינו כתוב	— read but not written
— כתוב ואינו נקרא	— written but not read
הטקסט המנוקד	The vocalized text
ניקוד מהיר בלי ניתוח — אפשר לתקן במקום ולהעתיק	Quick vocalization without analysis — you can fix it in place and copy it
ניקוד בלבד	Vocalization only
מפת הפסוק לפי הטעמים	Verse map by cantillation
ניתוח הניקוד והטעמים	Analysis of the vowel marks and cantillation
הכללים בטקסט	The rules in the text
לא זוהו כללים.	No rules were found.
טבלאות הגזרות בספר הדקדוק	The gzarot tables in the grammar book
הטבלאות בספר הדקדוק	The tables in the grammar book
בינוני:	Present:
עתיד	Future
ציווי	Imperative
עבר	Past
גוף	Person
מילה:	Word:
בניין:	Binyan:
הפירוש המתאים ביותר:	Best match:
פתיחת הערך	Open the entry
חזרה לערך	Back to the entry
חזרה לערך ←	Back to the entry ←
חזרה לרשימת כל המילים	Back to the full word list
העברת החלונית לצד השני	Move the panel to the other side
הדביקו כאן פרק או קטע…	Paste a chapter or a passage here…
הדביקו פסוק מנוקד ומוטעם…	Paste a vocalized verse with cantillation here…
אין טקסט בפרק הזה.	There is no text in this chapter.
לספר אין תוכן עניינים.	The book has no table of contents.
לספר אין תוכן עניינים — ‹ › עוברים בין קטעים.	The book has no table of contents — ‹ › moves between the passages.
ראש הספרייה	Top of the library
פתיחה בספר באוצריא	Open the book in Otzaria
פתיחת המקום בקורא של אוצריא	Open the place in the Otzaria reader
↗ באוצריא	↗ in Otzaria
פתוחים כעת באוצריא	Open now in Otzaria
התוסף לא מוסיף כפתורים מחוץ לדף שלו.	The plugin adds no buttons outside its own page.
כפתורים באוצריא	Buttons in Otzaria
הצג פירוש ושורש	Show the definition and the root
חדש: בוחרים אילו כפתורים יופיעו.	New: choose which buttons appear.
מתג דלוק — הכפתור מוצג באוצריא. כיבוי מסתיר אותו מיד; ההרשאות נשארות כמו שהן.	Switch on: the button is shown in Otzaria. Turning it off hides it at once; the permissions stay as they are.
לשון הקודש כמפרש על התנ"ך	Leshon HaKodesh as a commentary on Tanach
מילון ארמי עברי	Aramaic–Hebrew dictionary
מילון עברי	Hebrew dictionary
ניתוחים קודמים	Previous analyses
ברוכים הבאים ל"לשון הקודש"	Welcome to "Leshon HaKodesh"
שליחת משוב או דיווח כללי	Send feedback or a general report
אין היסטוריה עדיין.	There is no history yet.
ניקוי ההיסטוריה	Clear the history
נקה היסטוריה	Clear history
ייצוא רשימת מילים	Export the word list
מספר המילים	Word count
מספר המופעים לפי ספרי התנ"ך	Number of occurrences by Tanach book
באתרים (נפתחים בדפדפן)	On websites (they open in the browser)
מהבחירה בספר	From the selection in the book
זיהוי מלא	Full detection
זיהוי מדויק	Exact detection
ערך מדויק לבחירה	Exact entry for the selection
אולי התכוונתם	Did you mean
＋ מהמועדפים	＋ From favorites
＋ מההיסטוריה (20 אחרונות)	＋ From history (last 20)
שאלה הבאה ←	Next question ←
✓ ידעתי	✓ I knew it
✗ לא ידעתי	✗ I did not know
✓ בשינון	✓ In practice
✗ התשובה:	✗ The answer:
＋ לשינון	＋ To practice
✓ נכון	✓ Correct
כרטיסיות שינון בלשונית התרגול	Practice cards in the practice tab
לא נמצאה מילה לתרגול. נסו שוב.	No word was found for practice. Try again.
איפוס	Reset
ניקוי	Clear
מחיקה	Delete
עריכה	Edit
הוספה	Add
הבא	Next
הקודם	Previous
אחר	Other
נתח	Analyze
כלים	Tools
תולדות גדולי ישראל	History of the greats of Israel
`;
  const out = {};
  for (const line of src.split('\n')) {
    const i = line.indexOf('\t');
    if (i < 1) continue;
    const k = line.slice(0, i).trim(), v = line.slice(i + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
})();

/* תבניות למחרוזות שנבנות עם מספרים או שמות משתנים */
window.KLI_LANG_EN_PATTERNS = [
  [/^(\d+) מילים$/, '$1 words'],
  [/^(\d+) מילים באות (.+)$/, '$1 words in letter $2'],
  [/^הצג עוד \(([\d,]+)\)$/, 'Show more ($1)'],
  [/^נשלחו (\d+) סימונים\. תודה!$/, 'Sent $1 marks. Thank you!'],
  [/^בודק… (\d+)\/(\d+)$/, 'Checking… $1/$2'],
  [/^אות: (.+)$/, function (m, rest) { var D = window.KLI_LANG_EN; var tr = function (x) { if (D[x]) return D[x]; var a = /^([\d,]+) מילים$/.exec(x); if (a) return a[1] + ' words'; a = /^([\d,]+) שורשים$/.exec(x); if (a) return a[1] + ' roots'; if (x.indexOf(' / ') > -1) return x.split(' / ').map(tr).join(' / '); return x; }; return 'Letter: ' + rest.split(' · ').map(tr).join(' · '); }],
  [/^מילה לועזית · (.+)$/, 'Loanword · $1'],
  [/^עוד פירושים \((\d+)\)$/, 'More definitions ($1)'],
  [/^([\u05D0-\u05EA"׳״]+) \((\d+)\)$/, '$1 ($2)'],
  [/^(\d+) ערכים עם פירוש$/, '$1 entries with a definition'],
  [/^(\d+) צורות עבריות בכל הנטיות$/, '$1 Hebrew forms in all inflections'],
  [/^(\d+) צורות בתנ"ך$/, '$1 forms in Tanach'],
  [/^(\d+) מילים בסך הכל$/, '$1 words in total'],
  [/^(\d+) שורשים$/, '$1 roots'],
];

/* השלמת מחרוזות Mishpacha: לשוניות, כרטיסי הסבר, ניתוח משפט, סטטיסטיקות ואודות. */
Object.assign(window.KLI_LANG_EN, {
  'לכל מילה: הניקוד, השורש והבניין (זיהוי אוטומטי, משוער), פירוש קצר, וכללי הדקדוק, הניקוד והטעמים שבה. כשאין ניקוד בטקסט — הוא מושלם מהנקדן המקומי, ואם אינו מותקן — מצורת המילה בתנ"ך או מהמילון. טעמים אי אפשר להשלים: הם מנותחים כשהם בטקסט (העתקה מספר תנ"ך מוטעם באוצריא). Ctrl+Enter — ניתוח.':
    'For each word: vocalization, root and binyan (automatic, estimated), a short definition, and the grammar rules, vocalization and cantillation it has. When the text has no vocalization — it is completed from the local vocalizer, or if that is not installed — from the word form in Tanach or from the dictionary. Cantillation cannot be completed: it is analyzed when present in the text (copy from a vocalized Tanach in Otzaria). Ctrl+Enter — analyze.',
  'ניתוח משפט': 'Sentence analysis',
  'נתח': 'Analyze',
  'ניקוד בלבד': 'Vocalize only',
  'ניקוד מהיר בלי ניתוח — אפשר לתקן במקום ולהעתיק': 'Quick vocalization without analysis — editable in place and copyable',
  'כתבו או הדביקו משפט, פסוק או קטע. בלי ניקוד — הניקוד יושלם מהנקדן או מהתנ"ך והמילון…': 'Type or paste a sentence, verse or passage. Without vocalization — it will be completed from the vocalizer, Tanach or the dictionary…',
  'כתבו או הדביקו משפט, פסוק או קטע. בלי ניקוד — הניקוד יושלם מהנקדן או מהתנ': 'Type or paste a sentence, verse or passage. Without vocalization — it will be completed from the vocalizer, Tanach or the dictionary…',
  '⬇ ייצוא הניתוח': '⬇ Export analysis',
  'דף אינטרנט (.html)': 'Web page (.html)',
  'PDF / הדפסה': 'PDF / Print',
  'טקסט (.txt)': 'Text (.txt)',
  'ניקוי': 'Clear',
  'מנתח…': 'Analyzing…',
  'מילים': 'Words',
  'כל המילים מכל המאגרים, עם סינון לפי אות, מקור המילה, הופעה בתנ"ך ומקור ההגדרה; חיפוש מציג את הערך המבוקש':
    'All words from every dataset, filtered by letter, word source, occurrence in Tanach and definition source; search shows the requested entry',
  'פירוש מילה מסומנת': 'Definition of a selected word',
  'סימון מילה או ביטוי בספר מציג פירוש, שורש ובניין; גם מהתפריט בלחיצה ימנית ומהסרגל העליון של הקורא':
    'Selecting a word or phrase in a book shows its definition, root and binyan; also from the right-click menu and the reader top bar',
  'שורשים': 'Roots',
  'כל השורשים, עם סינון לפי אות, אורך (שתיים, שלוש, מרובע), גזרה ומקור; לכל שורש — כל המילים ממנו מכל המאגרים':
    'All roots, filtered by letter, length (two, three, four letters), conjugation class and source; for each root — every word derived from it across all datasets',
  'ניתוח': 'Analysis',
  'כתיבה או הדבקה של משפט או פסוק: שורש, בניין ופירוש לכל מילה, הכללים שבה, הניקוד ומפת הטעמים':
    'Type or paste a sentence or verse: root, binyan and definition for each word, its rules, vocalization and cantillation map',
  'קונקורדנציה לתנ"ך': 'Concordance for Tanach',
  'כל צורות השורש בתנ"ך ומופעיהן, מתוך ספריית אוצריא': 'All forms of the root in Tanach and their occurrences, from the Otzaria library',
  'כללי הדקדוק וספרי דקדוק': 'Grammar rules and grammar books',
  'ספר דקדוק מובנה עם מפתח מונחים, ספר השרשים לרד"ק וספר הבחור מהספרייה, וייבוא ספרים':
    'A built-in grammar book with a glossary, Radak’s Sefer HaShorashim and Sefer HaBachur from the library, and book import',
  'מועדפים, היסטוריה ודיווח': 'Favorites, history and reporting',
  'שמירת הגדרות, ייצוא, ודיווח על טעות בהגדרה או בשורש ישירות למפתח':
    'Save definitions, export, and report an error in a definition or root directly to the developer',
  'קונקורדנציה': 'Concordance',
  'קונקורדנציה היא רשימת כל המקומות שבהם מופיעה מילה. כאן — לכל מילה ולכל שורש: היכן הם מופיעים בתנ"ך, בכל הצורות.':
    'A concordance is a list of every place a word occurs. Here — for every word and every root: where they occur in Tanach, in all their forms.',
  'פירוש לכל מילה': 'A definition for every word',
  'בחרו מילה בספר — וההסבר מופיע מיד: פירוש, שורש, בניין, ומקומה הראשון בתנ"ך.':
    'Select a word in a book — and the explanation appears immediately: definition, root, binyan, and its first place in Tanach.',
  'כל המילים מסודרות לפי שורשיהן, עם סינון לפי אורך, גזרה ומקור.':
    'All words arranged by root, with filters by length, conjugation class and source.',
  'ניתוח משפט': 'Sentence analysis',
  'הדביקו פסוק או משפט: לכל מילה — ניקוד, שורש, פירוש, וכללי הדקדוק והטעמים שבה.':
    'Paste a verse or sentence: for each word — vocalization, root, definition, and the grammar rules and cantillation it has.',
  'כללי הדקדוק': 'Grammar rules',
  'ספר דקדוק מורחב ללשון הקודש — מן האותיות והניקוד ועד הטעמים — עם דוגמה מן התנ"ך לכל כלל.':
    'An expanded grammar book of Leshon HaKodesh — from letters and vocalization to cantillation — with a Tanach example for every rule.',
  'ערכים עם פירוש': 'entries with a definition',
  'ערכים עם פירוש ·': 'entries with a definition ·',
  'צורות עבריות בכל הנטיות ·': 'Hebrew forms in all inflections ·',
  'צורות בכל הנטיות': 'forms in all inflections',
  'צורות בתנ"ך': 'forms in Tanach',
  'צורות בתנ"ך ·': 'forms in Tanach ·',
  'מילים בסך הכל': 'words in total',
  'מילים בסך הכל ·': 'words in total ·',
  'שורשים ·': 'roots ·',
  'במספרים': 'In numbers',
  'מה התוסף עושה': 'What the plugin does',
  'מקורות': 'Sources',
  'ההגדרות, הנרדפים וראשי התיבות — ממאגר המילון של פרויקט כליקודש (KleiKodeshProject); המקור של כל הגדרה מצוין בערך. רשימות מילים נוספות: מילוג, ויקימילון והאקדמיה ללשון (המילים בלבד). קישורי הכרטסות — לפי שמות הערכים של "עינים למקרא".':
    'Definitions, synonyms and acronyms — from the dictionary dataset of the KleiKodeshProject; the source of each definition is noted in the entry. Additional word lists: Milog, Wiktionary and the Academy of the Hebrew Language (words only). Card links — by the entry names of “Einayim LaMikra”.',
  'שימו לב:': 'Note:',
  'המאגר עדיין בסינון, וייתכנו בו ערכים לא מילוניים, הגדרות כפולות או חסרות. השורשים והבניינים הם זיהוי אוטומטי של התוסף ועלולים לטעות — אפשר לתקן דרך "דיווח" בכל ערך.':
    'The dataset is still filtered, and may contain non-lexical entries, duplicate or missing definitions. Roots and binyanim are the plugin’s automatic identification and may be wrong — you can correct them via “Report” in any entry.',
  'שליחת משוב או דיווח כללי': 'Send feedback or a general report',
  'חנות התוספים ↗': 'Plugin store ↗',
  'עדכונים': 'Updates',
  'גרסה חדשה יוצאת מיד בגיטהאב. כדי לא להכביד, לחנות היא עולה אוטומטית פעמיים בשבוע, ורק אם היה עדכון; הקצב תלוי גם בשאר המפתחים.':
    'A new version is released immediately on GitHub. To avoid overloading, it reaches the store automatically twice a week, and only if there was an update; the pace also depends on the other developers.',
  'הגרסאות בגיטהאב ↗': 'Releases on GitHub ↗',
  'יומן שינויים': 'Changelog',
  'בתכנון': 'Roadmap',
  'היומן אינו זמין.': 'The changelog is not available.',
  'המסמך אינו זמין.': 'The document is not available.',
  'לשון הקודש כמפרש על התנ"ך': 'Leshon HaKodesh as a commentary on Tanach',
  'מסד הפירושים להצמדה לספרי התנ"ך באוצריא.': 'The definitions database for attachment to Tanach books in Otzaria.',
  '⬇ הורדת המסד': '⬇ Download the database',
  'ברוכים הבאים ל"לשון הקודש"': 'Welcome to “Leshon HaKodesh”',
  'טיפ: סמנו מילה בכל ספר באוצריא — הפירוש קופץ מעצמו. אפשר גם Ctrl+Alt+M או הכפתור בסרגל הקורא.':
    'Tip: select a word in any book in Otzaria — the definition pops up by itself. You can also use Ctrl+Alt+M or the button in the reader toolbar.',
  'כניסה ←': 'Get started →',
  'לא להציג שוב': 'Don’t show again',
  'בשימוש הראשון המילון נטען למכשיר — ואז הערכים, השורשים והניתוחים זמינים גם בלי אינטרנט.':
    'On first use the dictionary is loaded to the device — after that, entries, roots and analyses are available even without internet.',
  'טוען את המילון…': 'Loading the dictionary…',
  'הסבר בכללי הדקדוק: מילים ושורשים': 'Grammar rules: words and roots',
  'הסבר בכללי הדקדוק: ניתוח המשפט': 'Grammar rules: sentence analysis',
  'בלי ר"ת': 'without acronyms',
  'המילון / האקדמיה / ויקימילון': 'Dictionary / Academy / Wiktionary',
  'המילוג': 'Milog', 'ויקימילון': 'Wiktionary', 'האקדמיה': 'Academy',
  'מילים ממאגרים נוספים': 'Words from other datasets'
});
window.KLI_LANG_EN_PATTERNS.push(
  [/^במספרים$/, 'In numbers'],
  [/^([\d,]+) ערכים עם פירוש · ([\d,]+) צורות עבריות בכל הנטיות · ([\d,]+) צורות בתנ"ך · ([\d,]+) מילים בסך הכל(?: · ([\d,]+) שורשים)?$/,
   function (m, a, b, c, d, e) { return a + ' entries with a definition · ' + b + ' Hebrew forms in all inflections · ' + c + ' forms in Tanach · ' + d + ' words in total' + (e ? ' · ' + e + ' roots' : ''); }],
  [/^פירוש וניתוח לשון הקודש · גרסה (.+)$/, 'A dictionary and analysis of Leshon HaKodesh · version $1'],
  [/^מקורות ומפרשים \((\d+)\)$/, 'Sources and commentaries ($1)'],
  [/^(\d+) שורשים$/, '$1 roots'],
  [/^שורש: (.+)$/, 'Root: $1'],
  [/^([\d,]+) מילים מכל המאגרים(.*)$/, function (m, n, rest) { rest = rest.replace('. השיוך לשורש אוטומטי ועלול לטעות.', '').replace(' · השורש בספר השרשים לרד"ק', ' · the root is in Sefer HaShorashim by Radak').replace(' · שורש משוער', ' · estimated root'); return n + ' words from all datasets' + rest + '. The assignment to a root is automatic and may be wrong.'; }],
  [/^השורש "(.+)" לא נמצא באינדקס\. אפשר להוסיף אותו בכפתור "\+ הוספת שורש"\.$/, 'The root “$1” was not found in the index. You can add it with the “+ Add root” button.'],
  [/^המילה אינה במאגרי הצורות.*$/, 'The word is not in the form datasets (Tanach, Hspell, Milog, Wiktionary, Academy). It may be spelled differently — you can search for it in Otzaria and in the concordance.']
);

Object.assign(window.KLI_LANG_EN, {
  'זיהוי אוטומטי': 'Automatic detection',
  'כל השורשים': 'All roots',
  'ללא סינון': 'No filter',
  '+ הוספת שורש': '+ Add root',
  'ייצוא רשימת המילים': 'Export the word list',
  'דיווח על קטע': 'Report a passage',
  'מפת פסוק לפי הטעמים': 'Verse map by cantillation'
});
/* concordance variant: interface strings, filters, Aramaic tab and Hebrew-source notes */
Object.assign(window.KLI_LANG_EN, {
  'הכל': 'All',
  'עם פירוש (רד"ק)': 'With a definition (Radak)',
  'עם פירוש (רד״ק)': 'With a definition (Radak)',
  'ספר השרשים לרד"ק': 'Sefer HaShorashim by Radak',
  'ספר השרשים לרד״ק': 'Sefer HaShorashim by Radak',
  'תוספת התוסף': 'Plugin addition',
  'תיקון התוסף': 'Plugin correction',
  'כל האורכים': 'All lengths',
  'שורש בן שלוש': 'Three-letter root',
  'שורש מרובע': 'Four-letter root',
  'שורש בן שתיים (גרעין דו־עיצורי)': 'Two-letter root (two-consonant core)',
  'כל הגזרות': 'All conjugation classes',
  'ל"ה': 'Lamed-he',
  'ע"ו/ע"י': 'Ayin-vav / ayin-yod',
  'פ"נ': 'Pe-nun',
  'פ"י': 'Pe-yod',
  'ע"ע': 'Ayin-ayin',
  'גרוניות': 'Gutturals',
  'כל המקורות (ללא משוער)': 'All sources (without estimated)',
  'הכל — מאומת ומשוער': 'All — verified and estimated',
  'בספר השרשים לרד"ק': 'In Sefer HaShorashim by Radak',
  'בספר השרשים לרד״ק': 'In Sefer HaShorashim by Radak',
  'מזוהה מן המילון בלבד': 'From the dictionary only',
  'במחלוקת / כמה אפשרויות': 'In dispute / several options',
  'משוער — לא אומת (מילים לועזיות וחדשות)': 'Estimated — not verified (loanwords and new words)',
  'הסבר בכללי הדקדוק: השורש ואותיות השימוש': 'Grammar rules: root and prefix letters',
  'הסבר בכללי הדקדוק: מילים נרדפות': 'Grammar rules: synonyms',
  'הסבר בכללי הדקדוק: הארמית שבמקרא ובגמרא': 'Grammar rules: Aramaic in Tanach and Talmud',
  'ספר מספריית אוצריא — כל מילה לחיצה, והפירוש בצד': 'A book from the Otzaria library — click any word for its definition',
  'סמנו קטע בספר ולחצו כדי לדווח עליו': 'Select a passage in the book and click to report it',
  'ייצוא והורדה': 'Export and download',
  'Word מעוצב (.docx) מ-GitHub ↗': 'Styled Word (.docx) from GitHub ↗',
  '⚠ נוצר על ידי בינה מלאכותית (AI) ועדיין לא עבר בדיקה של מומחה; ייתכנו טעויות. נכתב מחדש על פי ספרי הדקדוק המקובלים (לא הועתק). הקישורים ↗ פותחים ספרים מספריית אוצריא; מקום שלא נבדק מסומן "לא אומת".': '⚠ Created with artificial intelligence (AI) and not yet checked by an expert; errors are possible. Rewritten from standard grammar books (not copied). The ↗ links open books from the Otzaria library; a place that was not checked is marked "not verified".',
  'דקדוק לשון הקודש — מדריך מורחב': 'Grammar of Leshon HaKodesh — an expanded guide',
  'לחיצה כפולה על מילה בספר — ניתוח המילה (שורש, בניין, ערך).': 'Double-click a word in the book — word analysis (root, binyan, entry).',
  'הצג המלצות': 'Show recommendations',
  'הודעה קטנה על "אחת שאלתי", לכל היותר פעם בשבוע': 'A short message about "Achat Sha\'alti", at most once a week',
  'עדיין לא הוספתם פירושים. אפשר להוסיף מתוך ערך (״הוספת ערך״).': 'You have not added definitions yet. You can add one from an entry (“Add an entry”).',
  'אחת שאלתי': 'Achat Sha\'alti',
  'המלצה': 'Recommendation',
  'מאת': 'By',
  'סגירה': 'Close',
  'להורדה ↗': 'Download ↗',
  'להסבר בפורום ↗': 'Read on the forum ↗',
  'שמור דף הסבר': 'Save the explanation page',
  'שמור דף הסבר וקישורים': 'Save the explanation page and links',
  'אל תציג שוב': 'Don\'t show again',
  '— הופך את המחשב לאוצריא ו-Word בלבד, כדי ללמוד בלי להתפזר.': '— turns the computer into Otzaria and Word only, so you can study without distractions.',
  'הופך את המחשב לאוצריא ו-Word בלבד, כדי ללמוד בלי להתפזר.': 'turns the computer into Otzaria and Word only, so you can study without distractions.',
  'אוצריא במצב "ללא גישה לאינטרנט" — אפשר לשמור קובץ קצר עם ההסבר והקישורים ולהעבירו למחשב מחובר.': 'Otzaria is in "no internet access" mode — you can save a short file with the explanation and links and move it to a connected computer.',
  'הקובץ נשמר בתיקיית ההורדות. פתחו אותו במחשב מחובר — הקישורים לחיצים': 'The file was saved to the Downloads folder. Open it on a connected computer — the links are clickable',
  'לא יוצג שוב. אפשר להחזיר בהגדרות ← "הצג המלצות"': 'Not shown again. You can restore it in Settings → "Show recommendations"',
  'להורדת קובץ ההתקנה ↗': 'Download the installer file ↗',
  'לפוסט בפורום אוצריא ↗': 'Otzaria forum post ↗',
  'אחת שאלתי – ללמוד בלי להתפזר': 'Achat Sha\'alti – study without distractions',
  'הורדת התוסף מ-GitHub': 'Download the plugin from GitHub',
  'בחנות התוספים של אוצריא': 'In the Otzaria plugin store',
  'במקום התוסף ״לשון הקודש״': 'Instead of the Leshon HaKodesh plugin',
  '״קונקורדנציה״ יוצאת במקום התוסף ״לשון הקודש״. ״לשון הקודש״ לא היה מסונן, ועל כן המשתמשים מתבקשים להסיר אותו.': '“Concordance” replaces the “Leshon HaKodesh” plugin. “Leshon HaKodesh” was not filtered, so users are asked to remove it.',
  'הגרסאות האחרונות בגיטהאב:': 'The latest versions on GitHub:',
  'המאגר המלא, אחרי סינון': 'The full dataset, after filtering',
  'המאגר המלא, אחרי סינון (הגרסה הזאת)': 'The full dataset, after filtering (this version)',
  'רק מילים שבספריית אוצריא, אחרי סינון; היא גם בתוך ״עינים למקרא״': 'Only words in the Otzaria library, after filtering; it is also inside “Einayim LaMikra”',
  'רק מילים שבספריית אוצריא, אחרי סינון; היא גם בתוך ״עינים למקרא״ (הגרסה הזאת)': 'Only words in the Otzaria library, after filtering; it is also inside “Einayim LaMikra” (this version)',
  'לשון נקיה ↗': 'Leshon Nekiya ↗',
  'אוצר הלשון ↗': 'Otzar HaLashon ↗',
  'המילים, מספר המופעים והמקומות — מנוסח התנ"ך. הפירושים הקצרים — מספר השרשים לרד"ק ומטבלת מילים שכיחות של התוסף. הנרדפות — מ״יאיר אור״ ומ״הכרמל״ למלבי"ם. ניתוח הצורות — Hspell. הארמית — מילות התלמודים שבספריית אוצריא, והמילונים שבאוצריא: פשיטא, שיח ישראל ופירוש אונקלוס על התורה.': 'The words, the number of occurrences and the places — from the wording of Tanach. The short definitions — from Sefer HaShorashim by Radak and the plugin word-frequency table. The synonyms — from “Yair Or” and “HaCarmel” by Malbim. Form analysis — Hspell. The Aramaic — the words of the Talmuds in the Otzaria library, and the dictionaries in Otzaria: Peshita, Siach Yisrael and Targum Onkelos on the Torah.',
  'השורשים והבניינים הם זיהוי אוטומטי של התוסף ועלולים לטעות — אפשר לתקן דרך "דיווח" בכל ערך.': 'The roots and binyanim are the plugin\'s automatic identification and may be wrong — you can correct them via "Report" in any entry.',
  'חד בדרא, המפתח הראשי, השהה את עבודתו — הפיתוח ממשיך 🙏': 'Chad Badra, the main developer, paused his work — development continues 🙏',
  'חד בדרא, המפתח הראשי של התוסף, השהה את עבודתו, כי היא גזלה מזמן הלימוד. הפיתוח לא נעצר: חיים אליעזר שלמה הצטרף להמשך הפיתוח, ושמו נוסף לשם המפתח של התוסף. ברכות ותודה רבה לו! ומי שעוד רוצה לעזור בפיתוח — מוזמן, הקישורים כאן.': 'Chad Badra, the main developer of the plugin, paused his work because it took time from study. Development did not stop: Chaim Eliezer Shlomo joined to continue development, and his name was added to the plugin developer name. Blessings and many thanks to him! Anyone who wants to help with development is invited — the links are here.',
  '⭐ תנו כוכב לחיים אליעזר שלמה בגיטהאב': '⭐ Star Chaim Eliezer Shlomo on GitHub',
  '⭐ לדירוג התוסף בחנות': '⭐ Rate the plugin in the store',
  '© כל הזכויות שמורות — קונקורדנציה, תוסף לאוצריא מאת Hadabadra (חד בדרא).': '© All rights reserved — Concordance, an Otzaria plugin by Hadabadra (Chad Badra).',
  '© כל הזכויות שמורות — קונקורדנציה, תוסף לאוצריא · Hadabadra': '© All rights reserved — Concordance, an Otzaria plugin · Hadabadra',
  'אין כרגע תכנון פתוח. בקשות אפשר לשלוח מכפתור הדיווח.': 'There is no open plan right now. You can send requests with the report button.',
  'אותה מילה בכתיב אחר (למשל משל ← מושל) — לבחירתכם לפי ההקשר.': 'The same word in another spelling (for example משל ← מושל) — choose by context.',
  'בתלמוד ובמילון הארמי': 'In the Talmud and the Aramaic dictionary',
  'תלמוד בבלי': 'Babylonian Talmud',
  'תלמוד ירושלמי': 'Jerusalem Talmud',
  'במילון בלבד': 'In the dictionary only',
  'מופע אחד:': 'One occurrence:',
  '— הקונקורדנציה למילה; לכל צורות השורש — מדף השורש': '— the concordance is for the word; for all root forms — see the root page',
  'הקונקורדנציה למילה; לכל צורות השורש — מדף השורש': 'the concordance is for the word; for all root forms — see the root page',
  'מילים שמוזכרות בפירוש הערך, ומילים שבפירושן מוזכר הערך.': 'Words mentioned in the definition, and words whose definition mentions this entry.',
  'נרדפים במאגר, והמילה בהכרמל ובספרי הנרדפות שבספרייה': 'Synonyms in the database, and the word in HaCarmel and the synonym books in the library',
  'חיפוש המילה בספרייה לפי סדר התקופות': 'Search for the word in the library in order of the periods',
  'התוסף גימטריא מתקדמת — המילה מועתקת ללוח': 'The Gematria Mitkademet plugin — the word is copied to the clipboard',
  'התוסף פרפראות לתנ״ך (דילוגי אותיות, גימטריה, ראשי תיבות) — המילה מועתקת ללוח': 'The Parparaot LaTanach plugin (letter skips, gematria, acronyms) — the word is copied to the clipboard',
  'התוסף קורא ZIM (ויקיסוגיה, מילון כלי קודש ועוד) — המילה מועתקת ללוח, להדבקה בחיפוש שם': 'The ZIM reader plugin (WikiSourcia, Kli Kodesh dictionary and more) — the word is copied to the clipboard to paste in its search',
  'רס"ג — שבעים המילים הבודדות (ספרייה גרסה 37)': 'Rasag — The Seventy Words (library version 37)',
  'הכרמל למלבי"ם — הערך בספר שבספרייה': 'HaCarmel by Malbim — the entry in the book in the library',
  'שם של אדם — אין שורש (ברירת מחדל)': 'A person\'s name — no root (default)',
  'צירוף או שם של כמה מילים — אין לו שורש אחד; השורש של כל מילה בערך שלה': 'A phrase or multi-word name — it has no single root; the root of each word is in its own entry',
  'מילה ארמית — אין שורש (ברירת מחדל; אפשר להפעיל בהגדרות)': 'An Aramaic word — no root (default; can be enabled in settings)',
  'מילה שאינה מוכרת (לועזית, ארמית, שם או מונח חדש) — השורש אינו מאומת ולכן אינו מוצג; אפשר להפעיל בהגדרות': 'An unrecognized word (loanword, Aramaic, name or new term) — the root is not verified and is therefore not shown; can be enabled in settings',
  'רשימת המילים הארמיות לא נטענה. סגרו את התוסף ופתחו אותו שוב.': 'The Aramaic word list did not load. Close the plugin and open it again.',
  'טוען את המילים הארמיות…': 'Loading the Aramaic words…',
  'ארמית ולשון התלמוד': 'Aramaic and the language of the Talmud',
  'חיפוש: מארמית לעברית': 'Search: Aramaic to Hebrew',
  'חיפוש: מעברית לארמית': 'Search: Hebrew to Aramaic',
  'כל המקורות': 'All sources',
  'המילון הארמי־עברי': 'The Aramaic–Hebrew dictionary',
  'לפי האל״ף־בי״ת': 'Alphabetical order',
  'לפי מספר המופעים': 'By number of occurrences',
  'אין מילה כזאת.': 'No such word.',
  'אין מילה כזאת. אפשר לחפש גם מעברית לארמית.': 'No such word. You can also search Hebrew to Aramaic.',
  'אין פירוש למילה הזאת במילונים.': 'There is no definition for this word in the dictionaries.',
  '→ לכל המילים הארמיות': '→ All Aramaic words',
  'כל המופעים בספריית אוצריא': 'All occurrences in the Otzaria library',
  'הערך בקונקורדנציה לתנ״ך': 'The entry in the Tanach concordance',
  'הערך בקונקורדנציה לתנ"ך': 'The entry in the Tanach concordance',
  'מילים סמוכות': 'Nearby words',
  'אין פירוש במילונים': 'No definition in the dictionaries',
  'לערך': 'To the entry',
  'חזרה לערך': 'Back to the entry',
  'הגבל לתנ"ך': 'Limit to Tanach',
  'חפש בכל הספרייה': 'Search the whole library',
  'ללא מופעים': 'No occurrences',
  'ללא מופעים בתנ"ך': 'No occurrences in Tanach',
  'לא נמצאו מילים לשורש הזה.': 'No words were found for this root.',
  'הועתק': 'Copied',
  'דף השורש הורד כקובץ טקסט': 'The root page was downloaded as a text file',
  'דיווח / תיקון שורש': 'Report / correct root',
  'בן שתיים': 'Two-letter',
  'בן שלוש': 'Three-letter',
  'מרובע': 'Four-letter',
  'רד"ק': 'Radak',
  'מן המילון': 'From the dictionary',
  'במחלוקת': 'In dispute',
  'משוער': 'Estimated',
  'מילים נרדפות: ': 'Synonyms: ',
  'בספר': 'In the book',
  'המילה לא נמצאה בספר זה.': 'The word was not found in this book.',
  'באור שמות הנרדפים שבתנ"ך': 'Beur Shemot HaNirdafim ShebaTanach',
  'אבן שלמה': 'Even Shlema',
  'הכרמל': 'HaCarmel',
  'הכרמל — "עיין"': 'HaCarmel — "See"',
  'עדיין אין מועדפים.': 'No favorites yet.',
  'עדיין אין מועדפים. לחצו': 'No favorites yet. Click',
  'על הגדרה כדי לשמור אותה כאן.': 'on a definition to save it here.',
  'הגדרות שסימנתם': 'Definitions you marked',
  '. לחיצה על הכותרת פותחת את הערך.': '. Clicking the title opens the entry.',
  'כתבו עד 10 מילים (מופרדות ברווח או בפסיק), או בחרו אות — וייווצר קובץ עם הפירושים.': 'Write up to 10 words (separated by a space or comma), or choose a letter — and a file with the definitions will be created.',
  'למשל: אהבה, שלום, ברכה': 'For example: ahavah, shalom, berachah',
  'מילים באות ': 'Words in letter ',
  'רשימת מילים': 'Word list',
  '⬇ ייצוא': '⬇ Export',
  '🟢 הנקדן פעיל': '🟢 Vocalizer active',
  '⚪ הנקדן כבוי בהגדרות': '⚪ Vocalizer is off in settings',
  '⚪ הנקדן לא מחובר': '⚪ Vocalizer not connected',
  'מהתנ"ך': 'from Tanach',
  'נקדן': 'vocalizer',
  'התנ"ך שבספרייה': 'the Tanach in the library',
  'טקסט': 'text',
  'פתיחת המופע הראשון': 'Open the first occurrence',
  '→ חזרה': '→ Back',
  'ברוכים הבאים ל"קונקורדנציה"': 'Welcome to "Concordance"',
  'כל מילה בתנ"ך': 'Every word in Tanach',
  'בחרו מילה בספר, ותראו כמה פעמים היא מופיעה בתנ"ך, היכן לראשונה, ומה השורש.': 'Choose a word in a book and see how many times it appears in Tanach, where it first appears, and what its root is.',
  'המילון': 'Dictionary',
  'צורות התנ"ך': 'Tanach forms',
  'כל המילים שבתלמוד הבבלי ובתלמוד הירושלמי, עם מספר המופעים והמקום הראשון, והמילונים הארמיים־עבריים שבאוצריא; חיפוש מארמית לעברית ומעברית לארמית': 'All the words of the Babylonian Talmud and the Jerusalem Talmud, with the number of occurrences and the first place, and the Aramaic–Hebrew dictionaries in the Otzaria library; search from Aramaic to Hebrew and from Hebrew to Aramaic',
  'המלבי"ם — ההבדל בין מילים נרדפות במקרא': 'Malbim — the difference between synonyms in Tanach',
  'ביאור שמות נרדפים במקרא': 'Beur Shemot Nirdafim BaMikra',
  'בסופו — ביאור הגר"א לשמות נרדפים': 'At the end — the Gra\'s commentary on synonyms',
  'אפשר לאשר את ההרשאות ולבחור רק חלק מהכפתורים. מתג דלוק — הכפתור מוצג; כיבוי מסתיר אותו מיד.': 'You can approve the permissions and choose only some of the buttons. A switch that is on shows the button; turning it off hides it at once.',
  'חיפוש בקונקורדנציה': 'Search in the concordance',
  'חפש גם בקונקורדנציה': 'Search in the concordance too',
  'סרגל הקורא': 'Reader toolbar',
  'תפריט לחיצה ימינית בקורא': 'Reader right-click menu',
  'תפריט לחיצה ימנית בקורא': 'Reader right-click menu',
  'חלון החיפוש': 'Search dialog',
  'לא ניתנים להסתרה כאן: כפתורים בשדות החיפוש; קיצורי מקלדת (אפשר לבטל בהגדרות אוצריא ← קיצורי מקשים)': 'Cannot be hidden here: buttons in search fields; keyboard shortcuts (can be disabled in Otzaria settings → Keyboard shortcuts)',
  'מתג דלוק — הכפתור מוצג באוצריא. כיבוי מסתיר אותו מיד; ההרשאות נשארות כמו שהן.': 'Switch on: the button is shown in Otzaria. Turning it off hides it at once; the permissions stay as they are.',
  'התוסף לא מוסיף כפתורים מחוץ לדף שלו.': 'The plugin adds no buttons outside its own page.',
  'לשונית חדשה, ״ארמית״: כל המילים שבתלמוד הבבלי ובתלמוד הירושלמי, עם מספר המופעים והמקום הראשון, והמילונים הארמיים־עבריים שבאוצריא. אפשר לחפש מארמית לעברית ומעברית לארמית.': 'A new tab, “Aramaic”: all the words of the Babylonian Talmud and the Jerusalem Talmud, with the number of occurrences and the first place, and the Aramaic–Hebrew dictionaries in the Otzaria library. You can search from Aramaic to Hebrew and from Hebrew to Aramaic.',
  'מילה מן הגמרא שמסמנים בספר נפתחת בפירוש הארמי שלה, ובכל ערך מן התנ״ך מופיע גם מה שיש עליו בתלמוד.': 'A word from the Talmud that you select in a book opens with its Aramaic definition, and every entry from Tanach also shows what the Talmud has about it.',
  'באודות: קישורים לגרסאות של ״לשון הקודש״.': 'In About: links to the “Leshon HaKodesh” versions.',
  'תוסף חדש: קונקורדנציה לתנ״ך. רק מילים שמופיעות בתנ״ך, מסודרות לפי מילה ולפי שורש, עם מספר המופעים והמקום הראשון.': 'New plugin: a concordance for Tanach. Only words that appear in Tanach, arranged by word and by root, with the number of occurrences and the first place.',
  'כל המילים שבתלמוד הבבלי': 'All the words of the Babylonian Talmud',
  'המילוג': 'Milog',
  'האקדמיה': 'Academy',
  'בן שתיים': 'Two-letter',
  'בן שלוש': 'Three-letter',
  'בן ארבע': 'Four-letter'
});
window.KLI_LANG_EN_PATTERNS.push(
  [/^([\d,]+) מילים$/, '$1 words'],
  [/^רשימת המילים הנרדפות במאגר \(([\d,]+)\)$/, 'Synonym words in the dataset ($1)'],
  [/^([\d,]+) מילים באות (.+) · חיפוש בשורה למעלה מציג רק את המילה המבוקשת$/, '$1 words in letter $2 · search in the bar above shows only the requested word'],
  [/^([\d,]+) שורשים · (.*?)(?:; )?השיוך של כל מילה לשורש אוטומטי\. לחיצה פותחת את כל המילים מהשורש מכל המאגרים\.$/, function (m, n, mid) {
    if (/^שורשים משוערים/.test(mid)) mid = 'Estimated roots — identified by pattern only and not verified; most are loanwords or new words with no Hebrew root';
    else if (/^השורשים החלשים/.test(mid)) mid = 'Weak roots by their two-consonant core (following Menachem and Dunash); for a pe-vav and lamed-he root the core is the two stable letters';
    else mid = 'Only verified roots (Sefer HaShorashim by Radak, the dictionary or Tanach forms); estimated roots are under the "estimated" filter';
    return n + ' roots · ' + mid + '. The assignment of each word to a root is automatic. Click opens all words from the root across all datasets.';
  }],
  [/^בונה את אינדקס השורשים… (\d+)%$/, 'Building the root index… $1%'],
  [/^שורשים המתחילים ב־(.+)$/, 'Roots that start with $1'],
  [/^(.+) · ([\d,]+) מופעים בצורה זו$/, '$1\u200E · $2 occurrences in this form'],
  [/^המילה נמצאת בתנ"ך עם אות שימוש( \([^)]*\))?.*$/, function (m, par) {
    return 'The word appears in Tanach with a preformative letter' + (par || '') + ' — the concordance is for the word; for all root forms — see the root page';
  }],
  [/^מילה לועזית \((.+)\) — אין לה שורש לפי כללי העברית$/, 'Loanword ($1) — it has no root under Hebrew rules'],
  [/^עינים למקרא — (.+?)( \(לפי השורש\))? ↗$/, 'Einayim LaMikra — $1$2 ↗'],
  [/^ספר השרשים לרד"ק — שורש (.+)$/, 'Sefer HaShorashim by Radak — root $1'],
  [/^([\d,]+) מופעים · ראשון:$/, '$1 occurrences · first:'],
  [/^בבלי ([\d,]+)$/, 'Babylonian $1'],
  [/^ירושלמי ([\d,]+)$/, 'Jerusalem $1'],
  [/^בבלי ([\d,]+) · ירושלמי ([\d,]+)$/, 'Babylonian $1 · Jerusalem $2'],
  [/^קונקורדנציה: (.+)$/, 'Concordance: $1'],
  [/^המילה בלבד \(עם אותיות שימוש\) · שורש (.+?)( \(משוער\))?$/, 'The word only (with preformative letters) · root $1$2'],
  [/^כל צורות השורש · שורש (.+?)( \(משוער\))?$/, 'All forms of the root · root $1$2'],
  [/^הכל · ([\d,]+)$/, 'All · $1'],
  [/^לא ניתן לפתוח את (.+) בספרייה$/, 'Cannot open $1 in the library'],
  [/^([\d,]+) מופעים$/, '$1 occurrences'],
  [/^סימונים חדשים שטרם נשלחו: (\d+)$/, 'New marks not sent yet: $1'],
  [/^הנקדן הוא תוסף אוצריא נפרד \(באדיבות יוסף שלום בן שטרית\) שאינו בחנות; מורידים אותו מהפורום: (.+)$/, 'Nakdan is a separate Otzaria plugin (courtesy of Yosef Shalom ben Sheetrit) that is not in the store. Download it from the forum: $1'],
  [/^כל מילות התנ"ך, לפי מילה ולפי שורש · גרסה (.+)$/, 'All the words of Tanach, by word and by root · version $1'],
  [/^⭐ תנו כוכב ל(.+) בגיטהאב$/, '⭐ Star $1 on GitHub'],
  [/^מילים נרדפות: (.+)$/, 'Synonyms: $1'],
  [/^חפש "(.+)"$/, 'Search "$1"'],
  [/^(.+) — אינו בספרייה שלך\.$/, function (m, t) { var D = window.KLI_LANG_EN; return (D[t] || t) + ' — is not in your library.'; }],
  [/^"(.+)" בספרי הנרדפות — מתוך ספריית אוצריא$/, '"$1" in the synonym books — from the Otzaria library'],
  [/^הטקסט המנוקד \((.+)\)$/, function (m, x) { var D = window.KLI_LANG_EN; return 'The vocalized text (' + (D[x] || x) + ')'; }],
  [/^([\d,]+) מילים באות (.+)$/, '$1 words in letter $2'],
  [/^כל המילים שבתלמוד הבבלי \(([\d,]+)\) ובתלמוד הירושלמי \(([\d,]+)\), גם אלה שבלשון הקודש, עם מספר המופעים והמקום הראשון; והמילונים הארמיים־עבריים שבאוצריא \(([\d,]+) ערכים\)\.$/, 'All the words of the Babylonian Talmud ($1) and the Jerusalem Talmud ($2), including those in Leshon HaKodesh, with the number of occurrences and the first place; and the Aramaic–Hebrew dictionaries in the Otzaria library ($3 entries).']
);
/* labels that stayed in Hebrew on the word, root and word-list screens */
Object.assign(window.KLI_LANG_EN, {
  'לשון המקרא': 'Biblical Hebrew',
  'יש מילים שהמילונים והמפרשים חלוקים בשורשן; לחיצה על שורש פותחת את דף השורש החלופי.': 'Dictionaries and commentators disagree about the root of some words; click a root to open the alternative root page.',
  'צורת המילה (התוסף)': 'Word form (plugin)'
});
window.KLI_LANG_EN_PATTERNS.push(
  [/^(.+) — בדקדוק$/, '$1 — in the grammar book'],
  [/^לשורש (.+) יש ערך בספר השרשים לרד"ק — מילון לשון המקרא$/, 'The root $1 has an entry in Sefer HaShorashim by Radak, a dictionary of Biblical Hebrew'],
  [/^(רד"ק|המילון|משוער) · במחלוקת$/, function (m, a) { return window.KLI_LANG_EN[a] + ' · In dispute'; }]
);
window.KLI_LANG_EN['חדש: ממשק באנגלית. שפת הממשק נקבעת לפי שפת אוצריא, ואפשר לבחור בעצמכם בהגדרות ← ״שפת ממשק״: לפי אוצריא, עברית או English. הפירושים והמקורות נשארים בעברית.'] = 'New: an English interface. The language follows Otzaria, and you can choose it yourself in Settings → “Interface language”: by Otzaria, Hebrew or English. Definitions and sources stay in Hebrew.';
window.KLI_LANG_EN_PATTERNS.push([/^שורש ([א-ת]{2,5})$/, 'Root $1']);
