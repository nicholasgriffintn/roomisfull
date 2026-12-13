import { asArray } from "../../utils/array";
import { getRoomName } from "./event";
import { processXmlEvent } from "./xml-event";
import type { Schedule } from "./schedule";
import { xml2json } from "xml-js";

import type { Day, Person, XmlPersonFull } from "../../types";
import { flattenData } from "../../utils/data";
import { flattenConference } from "./conference";

export async function parseXml(text: string, year: string): Promise<Schedule> {
	const data = await xml2json(text, {
		compact: true,
		ignoreDeclaration: true,
		ignoreInstruction: true,
		ignoreComment: true,
		ignoreDoctype: true,
		ignoreCdata: true,
		textFn: (value) => value.trim(),
	});

	const parsed = JSON.parse(data);
	const result = flattenData<{
		conference: Record<string, { _text?: string }>;
		day: Day[];
		persons?: { person: XmlPersonFull[] | XmlPersonFull };
	}>(parsed.schedule);

	if (!result?.conference) {
		throw new Error("Invalid schedule: missing conference data");
	}

	const persons: Person[] = [];

	for (const person of asArray(result.persons?.person)) {
		if (!person._attributes?.id) {
			continue;
		}

		persons.push({
			id: person._attributes.id,
			name: person.name?._text || "",
			slug: person.slug?._text || "",
			biography: person.biography?._text,
			extended_biography: person.extended_biography?._text,
		});
	}

	return {
		conference: flattenConference(result.conference),
		persons,
		days: asArray(result.day).map((day) => {
			const { index, date, start, end } = day._attributes;
			const id = Number(index);
			const rooms = asArray(day.room).map((room) => {
				const name = getRoomName(room._attributes.name);
				const events = asArray(room.event)
					.map((event) => processXmlEvent(event, name, id, year))
					.filter((event) => event !== null);

				return { name, slug: room._attributes.slug, events };
			});

			return { id, date, start, end, rooms };
		}),
	};
}
