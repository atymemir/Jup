import type { Group, Tutor } from "./findbuddy";

export type ComparisonCourse = {
  id: string;
  title: string;
  subject: string;
  exam: string;
  languages: string[];
  city: string;
  price: number;
};

export function comparisonCourses(tutor: Tutor): ComparisonCourse[] {
  if (tutor.offerings !== undefined) {
    return tutor.offerings.filter((offering) => offering.active).map((offering) => ({
      id: offering.id,
      title: offering.title,
      subject: offering.subject,
      exam: offering.exam,
      languages: offering.languages,
      city: offering.format === "online" ? "Онлайн" : offering.city,
      price: offering.price,
    })).sort((a, b) => a.price - b.price || a.title.localeCompare(b.title));
  }
  return [{ id: "legacy", title: tutor.subject + " · " + tutor.exam, subject: tutor.subject,
    exam: tutor.exam, languages: [tutor.language], city: tutor.city, price: tutor.price }];
}

export function comparisonDetails(tutor: Tutor, course: ComparisonCourse | undefined, slots: Group[], now: number) {
  if (!course) return { next: undefined, price: null };
  const matches = slots.filter((slot) =>
    slot.tutor_id === tutor.id && slot.capacity === 1 && !slot.enrollment_closed &&
    slot.reserved < slot.capacity && Date.parse(slot.starts_at) >= now + 30 * 60000 &&
    (!slot.offering_id || tutor.offerings === undefined || slot.offering_id === course.id) &&
    slot.subject === course.subject && slot.exam === course.exam &&
    course.languages.includes(slot.language) && slot.city === course.city,
  ).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return { next: matches[0], price: Math.min(course.price, ...matches.map((slot) => slot.price)) };
}

export function comparisonPair(tutors: Tutor[], left: string, right: string) {
  const first = tutors.find((tutor) => tutor.id === left) ?? tutors[0];
  const second = tutors.find((tutor) => tutor.id === right && tutor.id !== first?.id)
    ?? tutors.find((tutor) => tutor.id !== first?.id);
  return first && second ? [first, second] : [];
}
