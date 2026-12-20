'use strict';
// Discover Yourself: 15 questions with options preserved from the supplied question bank.
// Option positions map to informal exploration dimensions (A=analytical, B=helping, C=creative, D=practical).
// These are exploration preferences, not psychological types.
const DIMENSIONS = ['analytical', 'helping', 'creative', 'practical'];

const DIMENSION_LABELS = {
  analytical: 'Analytical thinking',
  helping: 'Helping and communicating',
  creative: 'Creativity and imagination',
  practical: 'Practical action and leadership',
};

const DIM_TEXT = {
  analytical: 'you often prefer to understand how things work and weigh the facts before deciding',
  helping: 'you often focus on people, communication and making others feel included',
  creative: 'you often look for original ideas, imaginative approaches and artistic expression',
  practical: 'you often like to take action, try solutions and move plans forward',
};

const DIM_ACTIVITIES = {
  analytical: ['Puzzles and problem-solving', 'Science and technology projects', 'Analysing information before deciding'],
  helping: ['Teaching or mentoring', 'Team activities and community work', 'Roles that involve listening to people'],
  creative: ['Art, design and storytelling', 'Imaginative or game-based projects', 'Experimenting with new styles'],
  practical: ['Starting a small project or business', 'Organising events and leading teams', 'Hands-on building and testing'],
};

const DIM_CAREERS = {
  analytical: ['software-engineer', 'civil-engineer', 'doctor'],
  helping: ['teacher', 'doctor', 'lawyer'],
  creative: ['painting', 'sketching', 'gaming'],
  practical: ['entrepreneur', 'ethical-hacking', 'civil-engineer'],
};

const PERSONALITY_QUESTIONS = [
  { title: 'Your perfect free day', text: 'You have a completely free day. What sounds the most exciting?', options: ['Solving a mystery or figuring out a tricky problem', 'Meeting friends and doing something together', 'Creating something artistic or imaginative', 'Planning a project or trying something new'] },
  { title: 'A surprise challenge', text: 'You are given a challenge you have never tried before. What is your first reaction?', options: ['I want to figure out how it works', 'I ask someone to work on it with me', 'I imagine different ways to approach it', 'I want to try immediately and see what happens'] },
  { title: 'Your role in a group', text: 'Your friends are planning a fun event. Which role would you naturally choose?', options: ['Organize the plan and keep everything on track', 'Make sure everyone feels included', 'Come up with a unique theme and decorations', 'Take charge and make the big decisions'] },
  { title: 'When something goes wrong', text: 'An app you use suddenly stops working. What are you most likely to do?', options: ['Explore the problem and try to understand it', 'Ask someone for ideas and discuss it', 'Think of an unusual workaround', 'Try different solutions until something works'] },
  { title: 'Your ideal environment', text: 'Which place would make you feel most comfortable doing an interesting task?', options: ['A quiet place where I can concentrate', 'A lively place where people share ideas', 'An inspiring place full of art and new things', 'A busy place where I can make things happen'] },
  { title: 'Making a difficult choice', text: 'You have two exciting opportunities but can choose only one. How do you decide?', options: ['Compare the facts and possible outcomes', 'Talk it over with people I trust', 'Choose the one that excites my imagination', 'Pick one and learn from the experience'] },
  { title: 'Learning something new', text: 'How do you most enjoy learning a new skill?', options: ['Understanding the steps and why they work', 'Learning with someone who can discuss it with me', 'Experimenting and finding my own style', 'Trying it hands-on straight away'] },
  { title: 'Your biggest motivation', text: 'Which feeling gives you the most satisfaction?', options: ['Finally solving something difficult', 'Helping someone and making them feel better', 'Turning an idea into something original', 'Achieving a goal I set for myself'] },
  { title: 'An unexpected change', text: 'Your plans suddenly change. What best describes you?', options: ['I want to understand the new situation first', 'I check how everyone else is feeling', 'I look for an exciting alternative', 'I quickly make a new plan and move forward'] },
  { title: 'Your dream project', text: 'If you could spend a week creating something, what would you choose?', options: ['A clever tool that solves a problem', 'A project that helps people in my community', 'A painting, story, game or original design', 'A small business or event from my own idea'] },
  { title: 'When someone disagrees with you', text: 'A friend disagrees with your idea. What would you most likely do?', options: ['Explain my reasons and examine the facts', 'Listen to their perspective and find common ground', 'Consider whether their idea inspires a better one', 'Stand by my view while being open to a good argument'] },
  { title: 'Your ideal achievement', text: 'Which achievement would make you proudest?', options: ['Solving a puzzle nobody could figure out', 'Making a real difference in someone\'s life', 'Creating something people remember', 'Leading an idea from start to finish'] },
  { title: 'A free workshop', text: 'You can attend one free workshop. Which one attracts you most?', options: ['Puzzles, science or problem-solving', 'Communication, teaching or teamwork', 'Art, storytelling or creative design', 'Entrepreneurship, leadership or practical projects'] },
  { title: 'When you feel stuck', text: 'You have tried something several times and it still isn\'t working. What do you tend to do?', options: ['Break it into smaller parts and analyze it', 'Ask someone to help me see another perspective', 'Try a completely different approach', 'Take a short break and return with fresh energy'] },
  { title: 'Your future self', text: 'Imagine yourself doing something you love. What matters most to you?', options: ['Learning, discovering and solving problems', 'Helping, teaching or connecting with people', 'Expressing ideas and making something original', 'Building, leading or achieving something meaningful'] },
];

module.exports = { DIMENSIONS, DIMENSION_LABELS, DIM_TEXT, DIM_ACTIVITIES, DIM_CAREERS, PERSONALITY_QUESTIONS };
