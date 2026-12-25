/** The part of the front door that needs the data: the story's opening, and what the labels mean. */

import { CERTAINTY_WORDS, CertaintyMark } from '../components/v2/Certainty';
import Strip from '../components/v2/Strip';
import { STORY } from '../data/topics';
import { fact } from '../facts/facts';

export default function HomeFacts() {
  const low = fact('life', 'avondale')!, high = fact('life', 'hydepark')!;
  return (
    <>
      <section className="band band-paper" aria-labelledby="home-story">
        <div className="wrap home-story">
          <div>
            <h2 id="home-story" className="heading">{STORY.question}</h2>
            <p className="lead" style={{ marginTop: 14 }}>{STORY.answer}</p>
            <p style={{ marginTop: 20 }}><a className="btn btn-main" href="#story">Read the story</a></p>
          </div>
          <div>
            <p style={{ fontWeight: 600, fontSize: 15 }}>Life expectancy. Each mark is a neighborhood.</p>
            <Strip fact={low} also={high} />
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="home-sure">
        <div className="wrap">
          <h2 id="home-sure" className="heading">Every number says how sure we are</h2>
          <ul className="labels">
            {CERTAINTY_WORDS.map((c) => (
              <li key={c.level}>
                <p className="labels-name"><CertaintyMark level={c.level} /> {c.name}</p>
                <p>{c.means}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
