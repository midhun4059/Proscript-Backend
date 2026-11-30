import { Counter } from "../models/counter.schema.js";

async function getNextSequence(counterName, session = null) {
  const options = {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true,
  };

  if (session) {
    options.session = session;
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: counterName },
    {
      $inc: { sequence: 1 },
    },
    options
  );

  return counter.sequence;
}

export { getNextSequence };