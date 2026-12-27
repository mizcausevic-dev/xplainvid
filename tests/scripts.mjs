// Script fixtures for the storyboard leak test. Every business here is invented.
//   lines    one per paragraph: the intents a careful reader would accept
//   software the script is about websites or apps, so the laptop style is on topic
export const SCRIPTS = [
  { id: 'deskmate', kind: 'SaaS', lines: [['hook', 'problem'], ['how'], ['change'], ['price'], ['cta']], text: `Your support team answers the same forty questions every week.

Deskmate reads your help docs and drafts replies in seconds.

In our pilot, first response time dropped from 6 hours to 40 minutes.

Deskmate costs $49 a month. Hiring another agent costs $4,200.

Start your free trial at deskmate.example.` },
  { id: 'invoices', kind: 'SaaS', lines: [['hook', 'problem'], ['how'], ['metric'], ['quote'], ['cta']], text: `Chasing late invoices is nobody's favourite Friday.

Paylark spots overdue invoices, writes a polite reminder, and follows up until you get paid.

Paylark has already sent 120,000 reminders for small studios.

"We stopped dreading the end of the month." – Dana Ruiz, studio manager

Try Paylark free at paylark.example.` },
  { id: 'scheduling', kind: 'SaaS', lines: [['hook', 'problem'], ['how'], ['list'], ['price'], ['cta']], text: `Booking one meeting should not take nine emails.

Slotwise checks every calendar, suggests a time and sends the invite.

It works where you already work: Calendar, Chat, Email and Phone.

Slotwise is $8 a month, while a part-time assistant is $900 a month.

Sign up at slotwise.example.` },
  { id: 'analytics', kind: 'SaaS', lines: [['hook', 'problem'], ['statement', 'problem'], ['change'], ['statement', 'problem'], ['cta']], text: `Do you know why people leave your checkout?

Most dashboards show you what happened, but they never tell you which step made people give up and go somewhere else.

Teams using Funnelfox cut checkout drop-off from 38% to 21%.

No tracking scripts, no cookies, no consent banner.

See a live demo at funnelfox.example.` },
  { id: 'cli-tool', kind: 'Dev tool', lines: [['hook', 'problem'], ['command'], ['change'], ['cta']], text: `Your test suite is slow because it runs everything, every time.

Install it with \`npm install -g quicktest\` and run it in any repo.

On our own codebase, a full run went from 14 minutes to 90 seconds.

Star Quicktest on GitHub or read the docs at quicktest.dev.` },
  { id: 'release-notes', kind: 'Dev tool', lines: [['hook'], ['list'], ['change'], ['command'], ['cta', 'statement']], text: `Portway 3.2 is out today.

What's new:
- Watch mode
- Typed config files
- Faster cold starts

Cold start time fell from 840 ms to 95 ms.

Upgrade with npm install portway@3.2.0

Read the full changelog at portway.dev/changelog.` },
  { id: 'agents', kind: 'Dev tool', lines: [['hook', 'problem'], ['how'], ['statement', 'problem'], ['cta']], text: `Code review is where good pull requests go to wait.

Mergewright reads the diff, runs the checks and writes the first review.

It never merges without a human.

Get started at mergewright.example.` },
  { id: 'database', kind: 'Dev tool', lines: [['hook', 'problem'], ['how'], ['price'], ['cta']], text: `Backups you have never restored are not backups.

Restorely restores your backup to a scratch database, checks every table, and emails you the result.

Restorely costs $19 per month. An hour of downtime costs $5,600.

Start for free at restorely.example.` },
  { id: 'watercolor', kind: 'Course', lines: [['hook'], ['how'], ['list'], ['date'], ['cta']], text: `You can paint a sky you are proud of this weekend.

You watch a short lesson, paint along and share your page with the class.

You will learn: washes, wet edges, clouds and light.

The next class starts on March 3, 2027 with Brushwell.

Enroll at brushwell.example.` },
  { id: 'spanish', kind: 'Course', lines: [['hook', 'problem'], ['statement', 'problem'], ['metric'], ['cta']], text: `Five years of Spanish class, and you still can't order lunch?

Real conversations are fast, messy and full of words your textbook skipped.

More than 3,200 students have finished the Hablemos program.

Book a free trial lesson at hablemos.example.` },
  { id: 'coding-course', kind: 'Course', software: true, lines: [['hook'], ['list'], ['quote'], ['price'], ['cta']], text: `Learn to build your first website in four weeks.

The course covers: HTML, CSS, layout and publishing.

"I shipped my portfolio in week three," said Omar, a former baker.

First Site costs $120. A typical bootcamp costs $9,500.

Join First Site at firstsite.academy.` },
  { id: 'budgeting', kind: 'Finance', lines: [['hook', 'problem'], ['how'], ['change'], ['cta']], text: `Most budgets fail by the second week.

Pennywell sorts your spending, sets one weekly number and warns you before you pass it.

Our testers grew their savings from $40 to $260 a month.

Download Pennywell at pennywell.example.` },
  { id: 'index-funds', kind: 'Finance', lines: [['hook', 'problem'], ['statement', 'change', 'metric'], ['price'], ['statement', 'cta']], text: `Fees are the quiet way to lose money.

A small yearly fee looks harmless until you see what it takes over thirty years.

On the same balance, one fund charges $30 a year and another charges $900 a year.

This is general information, not advice. Read the fund documents first.` },
  { id: 'invoicing-loan', kind: 'Finance', lines: [['hook', 'problem'], ['how'], ['metric'], ['cta']], text: `Banks say no to good shops every day.

Lendwell looks at your sales, makes an offer and pays out the next morning.

We have funded over 1,400 independent shops since 2021.

Apply at lendwell.example.` },
  { id: 'food-bank', kind: 'Nonprofit', lines: [['hook', 'problem'], ['how'], ['metric'], ['price', 'metric', 'statement', 'list'], ['cta']], text: `One in eight families near you skipped a meal this month.

Our volunteers collect surplus food, sort it and deliver it the same day.

Last year River Pantry served 48,000 meals.

$10 feeds a family for a day.

Donate at riverpantry.org.` },
  { id: 'river-cleanup', kind: 'Nonprofit', lines: [['hook'], ['metric'], ['date'], ['cta']], text: `The river belongs to all of us.

Clear Creek volunteers have pulled more than 12 tons of trash from its banks.

The spring cleanup starts on April 12 at the Mill Street bridge.

Bring gloves and a friend. Sign up at clearcreek.org.` },
  { id: 'literacy', kind: 'Nonprofit', lines: [['hook', 'problem'], ['change'], ['quote'], ['cta']], text: `A child who can't read by nine rarely catches up alone.

With a weekly reading partner, reading scores rose from 52% to 71%.

“She reads to her little brother now,” says Priya, a parent.

Volunteer one hour a week at pageturners.org.` },
  { id: 'bakery', kind: 'Local business', lines: [['hook'], ['how'], ['list'], ['cta']], text: `The best bread in Millbrook sells out by ten.

Our bakers mix at midnight, shape at three and bake at five.

This week: rye, olive sourdough and cardamom buns.

Order ahead at millbrookbread.example.` },
  { id: 'bike-shop', kind: 'Local business', lines: [['hook', 'problem'], ['price'], ['statement', 'problem', 'metric'], ['cta', 'statement']], text: `That clicking noise is not going away by itself.

A tune-up costs $65. A new drivetrain costs $240.

Most repairs are ready the same day.

Stop by Spoke & Chain on Alder Street.` },
  { id: 'dentist', kind: 'Local business', lines: [['hook', 'problem', 'statement'], ['list'], ['change'], ['cta']], text: `Nobody likes the waiting room, so we took it away.

At Brightside Dental:
- Text when you park
- Walk straight in
- Leave on time

Our average wait went from 25 minutes to 4 minutes.

Book your visit at brightside.example.` },
];
