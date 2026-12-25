// Names from the 53 "Semester Due" entries in the supplied payment register.
const RETURNING_SEMESTER_MEMBER_NAMES = [
  "Ethel Chinonso Chukwu",
  "Alimah Bolanle Saibu",
  "Abdulrahman Olaniyi Are",
  "Goodness Oluwapelumi Oni",
  "Omotola Stephanie Ogunnowo",
  "Precious Chidi",
  "Salaudeen Sofiat Tolani",
  "Ajani Aliyah",
  "Qasim Abdussalam",
  "Ilugbo Faridah",
  "Emmanuel Ugochukwu Amadi",
  "Abdullah Olaitan Saubana",
  "Paul Kehinde Losa",
  "Salamat Adebanke Bello",
  "Fathia Oyebode",
  "Yusroh Jumah",
  "Osinachi Precious Chiawa",
  "Kazeem Jilaniyyah",
  "Adebayo Success",
  "Idowu Ikuesan",
  "Serena Oritsejulomi",
  "Melody Peter",
  "Qasim Abdullah",
  "Ammaar Luqman",
  "George Eniola Osoba",
  "Odukoya Olubusayo",
  "Jamaal Abdulraheem",
  "Adedamola Shukroh",
  "Bolutife Deborah Babaniyi",
  "Olusola Olowookere",
  "Joseph Ifeanyichukwu Herbertson",
  "Zainab Abiodun Akintola",
  "Abdulganiu Abdulazeez Gbolahan",
  "Esther Atarere",
  "Joy Kome Ekeocha",
  "Vincent Okere",
  "Abdulazeem Salau",
  "Omotayo Idris Abdul-Ganiyy",
  "Momoh Asmau Aluraomo",
  "Chioma Cynthia Chimezie",
  "Adam Adedeji Tiamiyu",
  "Isiaq Gbemisola Ayomide",
  "Adeleye Precious",
  "Esther Akodu",
  "Balogun Faeza",
  "Yekeen Patricia",
  "Somotun Olakunle Abdulhafeez",
  "Hassan Muhammad-Quwam",
  "Desmond Alao",
  "Rebecca Unyodibe Anthony",
  "Ojogbue Michael",
  "Sherifah Hassan",
  "Hasan A-Raji",
] as const;

function normalizeMemberName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const RETURNING_MEMBER_NAMES = new Set(RETURNING_SEMESTER_MEMBER_NAMES.map(normalizeMemberName));

export function isReturningSemesterMember(name: string) {
  return RETURNING_MEMBER_NAMES.has(normalizeMemberName(name));
}

export const RETURNING_SEMESTER_MEMBER_COUNT = RETURNING_SEMESTER_MEMBER_NAMES.length;
