'use strict';
// Day in the Life: fictional, educational scenarios only. Not professional advice.
// Task "at" = minutes after the day's start time. "ok" marks a reasonable choice; "fb" explains why.
const C = (t, ok, fb) => ({ t, ok, fb });
const DEFAULT_START = 480; // 08:00

const DITL_SETUP = {
  entrepreneur: [
    { key: "business", label: "Business type", options: ["Online clothing store", "Bakery or small food business", "Handmade products business", "Digital services business", "Small technology startup", "Custom idea"] },
    { key: "start_time", label: "Start time", options: ["08:00", "09:00", "10:00"] },
  ],
  lawyer: [{ key: "type", label: "Kind of lawyer", options: ["Criminal Lawyer", "Family Lawyer", "Human Rights Lawyer", "Property Lawyer"] }],
  teacher: [
    { key: "level", label: "Teaching level", options: ["Primary School", "Middle School", "Secondary School"] },
    { key: "subject", label: "Subject", options: ["English", "Science", "Mathematics", "General Knowledge"] },
  ],
  gaming: [{ key: "role", label: "Introductory path", options: ["Game Designer", "Game Tester", "Game Developer"] }],
  painting: [{ key: "theme", label: "Theme", options: ["A calm morning", "A summer celebration", "Hope after a difficult time"] }],
  sketching: [{ key: "subject", label: "Subject", options: ["A cup", "A flower", "A tree", "A simple building", "A fictional character"] }],
};

const DITL = {
  doctor: { title: "Doctor", subtitle: "Listen to patients and choose a sensible next step.", intro: "You are a junior doctor on your first clinic day. All patients are fictional.", upload: false, tasks: [
    { at: 60, skill: "Asking good questions", title: "New patient has arrived!", text: "A patient says they have had a mild headache after studying for several hours. They have no fever. What is a reasonable first step?", choices: [
      C("Ask more about the headache, how long it has lasted and any other symptoms, and check for warning signs", true, "Good. Careful questions and warning-sign checks are how clinicians start. A sudden severe headache, confusion, weakness or trouble speaking needs urgent medical care."),
      C("Tell them it is definitely nothing and send them home", false, "Assuming without asking can miss important warning signs."),
      C("Suggest a specific medicine dose without asking anything", false, "Treatment should not be chosen before the situation is understood. Personal medical advice comes from a qualified clinician.")] },
    { at: 150, skill: "Recognising urgency", title: "Two patients, one urgent", text: "A patient in the waiting room is struggling to breathe. Another patient has a minor rash. Who do you see first?", choices: [
      C("The patient struggling to breathe", true, "Urgent breathing problems come first. Clinics use triage to decide the order of care."),
      C("The patient with the rash, because they arrived first", false, "Arrival order matters less than medical urgency."),
      C("Ask both to wait while you finish paperwork", false, "Delaying an urgent patient is unsafe.")] },
    { at: 300, skill: "Clear communication", title: "A nervous patient", text: "A patient is anxious about an upcoming blood test. What would help most?", choices: [
      C("Calmly explain what will happen, step by step", true, "Clear explanations reduce fear and build trust."),
      C("Tell them not to worry", false, "Dismissing feelings rarely helps."),
      C("Skip the explanation to save time", false, "Patients cope better when they know what to expect.")] },
  ] },

  "software-engineer": { title: "Software Engineer", subtitle: "Investigate a bug, check a feature and work with your team.", intro: "Your team has asked you to help build a simple app.", upload: false, tasks: [
    { at: 30, skill: "Problem-solving", title: "Login fails on one phone", text: "A tester says the login button does nothing on their phone, but it works on your laptop. What should you do first?", choices: [
      C("Reproduce it on a similar phone and check the error messages", true, "Reproducing the bug shows whether the problem is the device, the setup or the code."),
      C("Tell the tester the problem is on their side", false, "User reports are valuable. Investigate before deciding."),
      C("Rewrite the whole login system", false, "Rewriting without understanding the bug is risky and slow.")] },
    { at: 150, skill: "Attention to detail", title: "Email form rejects a valid address", text: "Users say the sign-up form rejects addresses like name.surname@school.edu.pk. Which check is most likely too strict?", choices: [
      C("A rule that does not allow dots or longer domain endings", true, "Overly strict pattern rules are a common cause. Testing many valid examples helps find them."),
      C("The screen colour", false, "Visual design does not change how input is validated."),
      C("The user's internet speed", false, "Validation is part of the form's logic, not the connection speed.")] },
    { at: 300, skill: "Teamwork", title: "A last-minute feature request", text: "A teammate wants to add a feature two days before launch that few users asked for. What is the best response?", choices: [
      C("Discuss user need, time and risk, then decide together", true, "Good teams weigh value against deadlines."),
      C("Add it quietly tonight", false, "Unplanned changes before launch can introduce bugs."),
      C("Refuse to talk about it", false, "Discussion helps the team choose wisely.")] },
  ] },

  "civil-engineer": { title: "Civil Engineer", subtitle: "Check a plan, respond to a site problem and keep the team informed.", intro: "You are helping a team plan a small community building. All plans are fictional.", upload: false, tasks: [
    { at: 60, skill: "Observation", title: "Check the site plan", text: "You are reviewing a simple plan for a community hall. Which step comes first?", choices: [
      C("Check the plan against the site conditions and measurements", true, "Plans must match the real site."),
      C("Start ordering materials", false, "Materials should follow approved plans and site checks."),
      C("Assume the dimensions are fine because they look right", false, "Dimensions must be checked, not assumed.")] },
    { at: 180, skill: "Safety awareness", title: "Water at the entrance", text: "After rain, water collects at the main entrance of the hall. What would you suggest?", choices: [
      C("Assess the drainage and propose a suitable drainage solution", true, "Good drainage protects both the building and the people using it."),
      C("Paint a warning sign and leave it", false, "A sign does not fix the cause."),
      C("Raise the floor with loose soil", false, "Unplanned changes can create new problems. Assess first.")] },
    { at: 330, skill: "Coordination", title: "Concrete work is delayed", text: "Work is delayed by a day. Which action is most sensible?", choices: [
      C("Tell the team, update the schedule and check the effect on other tasks", true, "Early communication keeps a project on track."),
      C("Hide the delay from the team", false, "Hidden delays cause bigger problems later."),
      C("Skip the curing time to catch up", false, "Shortcuts can weaken the structure.")] },
  ] },

  entrepreneur: { title: "Entrepreneur", subtitle: "Run a small business for a day and make practical decisions.", intro: "Choose your business and start time. Numbers are simple and fictional.", upload: false, tasks: [
    { at: 60, skill: "Financial awareness", title: "New order!", text: "A customer orders products worth Rs. 1,000. The products cost Rs. 600 to make. How much remains before other expenses?", choices: [
      C("Rs. 400", true, "Revenue minus cost gives the amount left before other expenses: 1,000 minus 600 is 400."),
      C("Rs. 600", false, "That is your cost, not the amount left."),
      C("Rs. 1,600", false, "Adding costs to revenue does not give profit.")] },
    { at: 180, skill: "Customer service", title: "A customer complains", text: "A customer says delivery took longer than promised. What would you reply?", choices: [
      C("Apologise, explain the delay and offer a fair update", true, "Honest, professional replies keep customers loyal."),
      C("Ignore the message", false, "Silence often makes customers angrier."),
      C("Blame the courier publicly", false, "Public blame harms your business reputation.")] },
    { at: 330, skill: "Planning", title: "A limited budget", text: "You have Rs. 2,000 for one improvement. Which is the best next step?", choices: [
      C("Test a small change, such as better product photos, and measure customer response", true, "Small tests reduce risk and show what customers value."),
      C("Spend it all on a large sign before testing anything", false, "Large spending before testing is risky."),
      C("Keep the money without a plan", false, "Money without a plan is easily lost.")] },
  ] },

  lawyer: { title: "Lawyer", subtitle: "Read a fictional case file, meet a client and organise your work.", intro: "Choose the kind of lawyer you would like to experience. All cases are fictional.", intros: {
    "Criminal Lawyer": "You will read a fictional case file and practise careful questioning and fact checking.",
    "Family Lawyer": "You will practise listening to families and organising information gently and clearly.",
    "Human Rights Lawyer": "You will practise weighing evidence and explaining rights in plain language.",
    "Property Lawyer": "You will practise reviewing documents, deadlines and ownership questions." },
    upload: false, tasks: [
    { at: 60, skill: "Careful reading", title: "Case file review", text: "Two accounts in the fictional case file disagree about a date. What should you do first?", choices: [
      C("Check the documents and list what is confirmed and what is unclear", true, "Separating confirmed facts from claims is the first step in careful practice."),
      C("Choose the account you find more convincing", false, "A preference is not evidence."),
      C("Assume the earlier date is correct", false, "Assumptions can damage a case.")] },
    { at: 180, skill: "Communication", title: "Client meeting", text: "A nervous client asks what will happen next. What is the best response?", choices: [
      C("Explain the steps in plain language and say what still needs confirming", true, "Plain, honest explanations build trust."),
      C("Promise a result", false, "Lawyers should not promise outcomes."),
      C("Use legal jargon only", false, "Clients need to understand their situation.")] },
    { at: 330, skill: "Organisation", title: "Deadline check", text: "You notice a document deadline next week, and one document is still missing. What do you do?", choices: [
      C("Note the deadline, ask for the document and set a reminder", true, "Organised follow-up prevents missed deadlines."),
      C("Hope it will be found later", false, "Missed deadlines can harm a client's case."),
      C("Ignore it until the day before", false, "Late action leaves little time to fix problems.")] },
  ] },

  teacher: { title: "Teacher", subtitle: "Explain ideas, handle a classroom moment and plan an activity.", intro: "Choose your level and subject. Your students are fictional.", upload: false, tasks: [
    { at: 60, skill: "Explaining ideas", title: "A student is confused", text: "A student does not understand your {subject} explanation. What would you try?", choices: [
      C("Explain the idea in a simpler way, with an example", true, "Different explanations help different learners."),
      C("Repeat the same words louder", false, "Repeating the same explanation rarely helps."),
      C("Move on and hope they catch up", false, "Checking understanding is important.")] },
    { at: 180, skill: "Patience and fairness", title: "Two students argue", text: "Two students argue during group work. What do you do?", choices: [
      C("Calmly ask each to explain their side and agree on a fair next step", true, "A calm, fair response keeps the class safe and respectful."),
      C("Punish the whole class", false, "Punishing everyone is unfair."),
      C("Ignore it", false, "Unresolved conflict can escalate.")] },
    { at: 300, skill: "Adaptability", title: "Some students finish early", text: "Some students finish early while others are still working. What is a good option?", choices: [
      C("Give them a useful extension activity", true, "Extension tasks keep everyone engaged."),
      C("Make them repeat the task endlessly", false, "Repetition without purpose does not help learning."),
      C("Let them disturb others", false, "Free time without a plan can disrupt the class.")] },
  ] },

  gaming: { title: "Gaming", subtitle: "Shape a level, test it with players and choose what to fix first.", intro: "Choose an introductory path. Games and players are fictional.", upload: false, tasks: [
    { at: 60, skill: "Creativity", title: "Plan a first level", text: "You are planning a simple first level. What matters most for beginners?", choices: [
      C("A clear goal and a gentle challenge", true, "New players need clear goals and a gradual learning curve."),
      C("The hardest enemies at the start", false, "Very hard starts often make players quit."),
      C("No instructions at all", false, "Players need guidance to understand the game.")] },
    { at: 180, skill: "Testing", title: "Players are stuck", text: "Players say they cannot tell how to jump. What is the best test?", choices: [
      C("Watch new players try the level and note where they hesitate", true, "Observing real players reveals confusion quickly."),
      C("Assume they will learn it eventually", false, "Assumptions do not fix confusion."),
      C("Remove the jump", false, "This removes a core mechanic instead of improving the instructions.")] },
    { at: 300, skill: "Prioritising", title: "Bug or artwork?", text: "You can fix either a crash or improve the background art. Which comes first?", choices: [
      C("Fix the crash", true, "Critical bugs block players and come first."),
      C("Improve the art", false, "Art cannot help if players cannot play."),
      C("Add new content instead", false, "Adding content before fixing bugs adds risk.")] },
  ] },

  "ethical-hacking": { title: "Ethical Hacking & Cybersecurity", subtitle: "Spot a scam, choose safer habits and report responsibly.", intro: "You are a cybersecurity trainee helping protect a fictional company. Only legal, authorised, defensive work is covered.", upload: false, tasks: [
    { at: 60, skill: "Security awareness", title: "A suspicious email", text: "An email says your account will be blocked unless you click a link and enter your password. What is the safest step?", choices: [
      C("Do not click. Report it through your organisation's security channel", true, "Legitimate services do not ask for passwords through urgent links. Reporting protects others too."),
      C("Click and check quickly", false, "Entering a password on a fake page gives attackers access."),
      C("Forward it to all colleagues", false, "Forwarding can spread the scam.")] },
    { at: 180, skill: "Password habits", title: "Choose a password", text: "Which option is the strongest?", choices: [
      C("A long, unique passphrase stored in a password manager", true, "Long unique passwords with a manager resist guessing and reuse."),
      C("Your name and birth year", false, "Personal details are easy to guess."),
      C("The same password for every account", false, "One leaked password would open many accounts.")] },
    { at: 300, skill: "Responsible testing", title: "An approved security check", text: "During an approved test of a fictional company site, you find private data exposed. What do you do?", choices: [
      C("Document it and report it through the agreed procedure", true, "Responsible reporting protects people and respects the agreed scope."),
      C("Share it publicly to show the problem", false, "Public exposure harms the people whose data it is."),
      C("Download a copy to study later", false, "Collecting private data goes beyond the approved scope.")] },
  ] },

  painting: { title: "Painting", subtitle: "Plan a painting from a theme, then reflect on your choices.", intro: "A client has asked for a painting that expresses a feeling. Choose a theme to begin.", upload: true, tasks: [
    { at: 60, skill: "Colour choice", title: "Choose a palette", text: "Your theme is {theme}. Which colour palette fits best?", choices: [
      C("A palette that matches the mood, such as soft tones for a calm theme", true, "Colour sets mood, so choosing it on purpose strengthens your story."),
      C("Random colours with no link to the theme", false, "Random choices can weaken the message."),
      C("Only black and grey for every theme", false, "Limited colour can work, but it does not suit every mood.")] },
    { at: 180, skill: "Composition", title: "Plan the layout", text: "Where would you place the main subject for the strongest focus?", choices: [
      C("Slightly off-centre, with space around it", true, "Off-centre placement with breathing space often draws attention."),
      C("Crammed into one corner", false, "Crowded edges can feel cramped."),
      C("Hidden behind other shapes", false, "The main subject should be clear.")] },
    { at: 300, skill: "Reflection", title: "Explain your intention", text: "Think about how your choices express the theme. You can upload your painting and write a short reflection on the next step.", choices: [
      C("I can explain how my colours and layout express the theme", true, "Explaining your intention is a valuable creative skill."),
      C("I am not sure yet, but I can describe what I tried", true, "Describing your process is a valuable way to learn."),
      C("I would rather not reflect on it", false, "A short reflection helps you learn from the experience.")] },
  ] },

  sketching: { title: "Sketching", subtitle: "Observe a subject, draw its shape first and build up detail.", intro: "Choose a simple subject to sketch. Drawing skill is not required.", upload: true, tasks: [
    { at: 60, skill: "Observation", title: "Start with shape", text: "Your subject is {subject}. What should you draw first?", choices: [
      C("The overall shape and proportions, with light guide lines", true, "Light outlines first let you correct proportions easily."),
      C("Tiny details such as texture", false, "Details first make correction harder."),
      C("Dark shading straight away", false, "Shading before shape often gives a messy result.")] },
    { at: 180, skill: "Proportion", title: "Compare with the object", text: "Your sketch looks taller than the real object. What should you do?", choices: [
      C("Compare heights and widths and adjust your lines", true, "Comparing measurements is how artists check proportion."),
      C("Keep it as it is", false, "Checking the sketch against reality improves it."),
      C("Erase the page and stop", false, "Adjusting is part of learning.")] },
    { at: 300, skill: "Shading", title: "Build up shading", text: "Your shading looks too dark. What should you try next?", choices: [
      C("Use lighter pressure and build up layers gradually", true, "Gradual shading gives you more control."),
      C("Press harder", false, "Pressing harder makes darkness harder to control."),
      C("Stop shading altogether", false, "Shading shows light and depth. Practise lighter layers instead.")] },
  ] },
};

module.exports = { DITL, DITL_SETUP, DEFAULT_START };
