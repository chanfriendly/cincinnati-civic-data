/** Every question the site answers for the whole city, with its answer. */

import { STORY, TOPICS, TOPIC_GROUPS, type Topic } from '../data/topics';
import { QUESTIONS } from '../facts/questions';

/** The place an answer covers, where that isn't simply the city. It ends a sentence here, so only names keep a capital. */
const elsewhere = (t: Topic) => (t.area.startsWith('City') || t.area.startsWith('A') ? null : t.area.replace('Five', 'five'));

export default function Topics() {
  return (
    <>
      <div className="wrap topics-top">
        <h1 className="title">Questions about the whole city</h1>
        <p className="lead read" style={{ marginTop: 16 }}>
          Each answer opens to the figures behind it, what they can’t tell you, and what you can do. The ones marked <span className="topics-story">Story</span> are told in pictures as you scroll.
        </p>
      </div>

      <div className="wrap topics">
        {TOPIC_GROUPS.map((g) => (
          <section key={g} className="topics-group" aria-labelledby={`group-${g[0]}${g.length}`}>
            <h2 id={`group-${g[0]}${g.length}`}>{g}</h2>
            <ul>
              {[...(g === STORY.group ? [STORY] : []), ...TOPICS.filter((t) => t.group === g)].map((t) => (
                <li key={t.id}>
                  <a href={`#${t.to}`}>{t.question}</a>
                  {t.to.startsWith('story') && ' '}
                  {t.to.startsWith('story') && <span className="topics-story">Story</span>}
                  <p>
                    {t.answer}
                    {elsewhere(t) && <span className="topics-area"> Covers {elsewhere(t)}.</span>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="band band-paper topics-near" aria-labelledby="topics-near">
        <div className="wrap">
          <h2 id="topics-near" className="heading">Or ask about one neighborhood</h2>
          <p className="nb-intro">Some answers, like the ones above on jail and buses, don’t split between neighborhoods. These do.</p>
          <ul className="asks">
            {QUESTIONS.map((q) => <li key={q.id}><a href={`#neighborhoods/any/${q.id}`}>{q.text}</a></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
