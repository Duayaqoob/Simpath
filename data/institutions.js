'use strict';
// Starter list of institutions. Program names, fees, eligibility and scholarships are NOT verified here.
// Each row is [name, country, region, official website, related career slugs].
// Confirm every detail on the official website and update `verified` only after checking.
const P = 'pakistan', I = 'international';
const INSTITUTIONS = [
  ['National University of Sciences and Technology (NUST)', 'Pakistan', P, 'https://nust.edu.pk', ['software-engineer', 'civil-engineer', 'ethical-hacking', 'entrepreneur']],
  ['Lahore University of Management Sciences (LUMS)', 'Pakistan', P, 'https://lums.edu.pk', ['entrepreneur', 'lawyer', 'software-engineer']],
  ['University of Engineering and Technology, Lahore (UET)', 'Pakistan', P, 'https://uet.edu.pk', ['civil-engineer', 'software-engineer']],
  ['FAST National University of Computer and Emerging Sciences', 'Pakistan', P, 'https://nu.edu.pk', ['software-engineer', 'ethical-hacking', 'gaming']],
  ['COMSATS University Islamabad', 'Pakistan', P, 'https://www.comsats.edu.pk', ['software-engineer', 'ethical-hacking']],
  ['NED University of Engineering and Technology', 'Pakistan', P, 'https://www.neduet.edu.pk', ['civil-engineer', 'software-engineer']],
  ['Aga Khan University', 'Pakistan', P, 'https://www.aku.edu', ['doctor', 'teacher']],
  ['King Edward Medical University', 'Pakistan', P, 'https://www.kemu.edu.pk', ['doctor']],
  ['Dow University of Health Sciences', 'Pakistan', P, 'https://www.duhs.edu.pk', ['doctor']],
  ['University of the Punjab', 'Pakistan', P, 'https://pu.edu.pk', ['lawyer', 'teacher']],
  ['National College of Arts', 'Pakistan', P, 'https://nca.edu.pk', ['painting', 'sketching']],
  ['Institute of Business Administration, Karachi', 'Pakistan', P, 'https://iba.edu.pk', ['entrepreneur']],
  ['Massachusetts Institute of Technology (MIT)', 'United States', I, 'https://www.mit.edu', ['software-engineer', 'civil-engineer', 'entrepreneur', 'ethical-hacking']],
  ['Stanford University', 'United States', I, 'https://www.stanford.edu', ['software-engineer', 'entrepreneur', 'doctor']],
  ['Carnegie Mellon University', 'United States', I, 'https://www.cmu.edu', ['software-engineer', 'gaming', 'ethical-hacking']],
  ['University of Oxford', 'United Kingdom', I, 'https://www.ox.ac.uk', ['doctor', 'lawyer']],
  ['University of Cambridge', 'United Kingdom', I, 'https://www.cam.ac.uk', ['doctor', 'software-engineer']],
  ['Imperial College London', 'United Kingdom', I, 'https://www.imperial.ac.uk', ['civil-engineer', 'software-engineer']],
  ['University College London (UCL)', 'United Kingdom', I, 'https://www.ucl.ac.uk', ['lawyer', 'teacher']],
  ['ETH Zurich', 'Switzerland', I, 'https://ethz.ch', ['civil-engineer', 'software-engineer']],
  ['Delft University of Technology', 'Netherlands', I, 'https://www.tudelft.nl', ['civil-engineer']],
  ['University of Toronto', 'Canada', I, 'https://www.utoronto.ca', ['doctor', 'software-engineer']],
  ['National University of Singapore (NUS)', 'Singapore', I, 'https://nus.edu.sg', ['doctor', 'software-engineer']],
  ['Royal College of Art', 'United Kingdom', I, 'https://www.rca.ac.uk', ['painting', 'sketching']],
  ['Rhode Island School of Design (RISD)', 'United States', I, 'https://www.risd.edu', ['painting', 'sketching']],
  ['DigiPen Institute of Technology', 'United States', I, 'https://www.digipen.edu', ['gaming']],
];
module.exports = { INSTITUTIONS };
