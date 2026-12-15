import mongoose from 'mongoose';
import StudyMaterial from '../models/StudyMaterial.js';
import { hasPlan } from '../middleware/auth.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { buildStudentProfilePrompt, completeWithModel, parseModelJson } from '../services/ai.js';
import { extractUploadedText, stripRichTextHtml } from '../services/generator.js';

const videoModel = String(process.env.FAL_VIDEO_MODEL || 'fal-ai/wan/v2.7/text-to-video').trim();
const validVideoModel = /^[a-z0-9-]+\/[a-z0-9.-]+(?:\/[a-z0-9.-]+)*$/i.test(videoModel);

export const getVideoStatus = (_req, res) => {
  res.json({
    configured: true,
    mp4Configured: Boolean(process.env.FAL_KEY) && validVideoModel,
    model: validVideoModel ? videoModel : null
  });
};

async function generateMp4(prompt, duration) {
  if (!process.env.FAL_KEY)
    throw Object.assign(
      new Error(
        'Real video rendering is not connected yet. Add FAL_KEY to the project root .env to enable MP4 generation.'
      ),
      { status: 503 }
    );
  if (!validVideoModel)
    throw Object.assign(new Error('FAL_VIDEO_MODEL must be a valid fal model path.'), { status: 500 });

  const headers = { Authorization: `Key ${process.env.FAL_KEY}`, 'Content-Type': 'application/json' };
  const submitted = await fetch(`https://queue.fal.run/${videoModel}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: prompt.slice(0, 4800),
      duration,
      resolution: '720p',
      aspect_ratio: '16:9',
      enable_prompt_expansion: true,
      enable_safety_checker: true
    }),
    signal: AbortSignal.timeout(45_000)
  });
  const queueJob = await submitted.json().catch(() => ({}));
  if (!submitted.ok) {
    const reason = String(queueJob.detail || queueJob.error || 'The video service rejected the request.');
    throw Object.assign(new Error(`Video rendering could not start: ${reason.slice(0, 260)}`), {
      status: submitted.status === 429 ? 429 : 502
    });
  }
  if (!queueJob.status_url || !queueJob.response_url)
    throw Object.assign(new Error('The video service returned an incomplete render job.'), { status: 502 });

  const startedAt = Date.now();
  while (Date.now() - startedAt < 9 * 60_000) {
    await new Promise(resolve => setTimeout(resolve, 4000));
    const statusResponse = await fetch(queueJob.status_url, { headers, signal: AbortSignal.timeout(25_000) });
    const status = await statusResponse.json().catch(() => ({}));
    if (!statusResponse.ok)
      throw Object.assign(new Error('Could not check video rendering progress. Please try again.'), { status: 502 });
    if (status.status === 'FAILED' || status.status === 'ERROR') {
      throw Object.assign(
        new Error(
          `Video rendering failed: ${String(status.error || status.detail || 'Provider returned failed status').slice(0, 240)}`
        ),
        { status: 502 }
      );
    }
    if (status.status === 'COMPLETED') {
      if (status.error)
        throw Object.assign(new Error(`Video rendering failed: ${String(status.error).slice(0, 240)}`), {
          status: 502
        });
      const resultResponse = await fetch(queueJob.response_url, { headers, signal: AbortSignal.timeout(45_000) });
      const result = await resultResponse.json().catch(() => ({}));
      const videoObj = result.video || result.data?.video || {};
      if (!resultResponse.ok || !/^https:\/\//.test(String(videoObj.url || '')))
        throw Object.assign(new Error('The video service finished but did not return a playable MP4.'), {
          status: 502
        });
      return {
        url: videoObj.url,
        contentType: videoObj.content_type || 'video/mp4',
        duration: videoObj.duration || duration
      };
    }
  }
  throw Object.assign(new Error('Video rendering is taking longer than expected. Please try again in a few minutes.'), {
    status: 504
  });
}

export const generateExplainerVideo = async (req, res) => {
  try {
    const requestedType = ['classic', 'animated', 'conversation'].includes(req.body?.videoType)
      ? req.body.videoType
      : 'classic';
    const requiredTier = ['animated', 'conversation'].includes(requestedType) ? 'max' : 'premium';
    if (!hasPlan(req.user, requiredTier)) {
      return res.status(403).json({
        error:
          requiredTier === 'max'
            ? 'Animated & conversation explainer videos require OnTrack Max.'
            : 'AI Explainer Videos require OnTrack Premium or Max.',
        code: 'PLAN_REQUIRED',
        requiredPlan: requiredTier
      });
    }
    const title = String(req.body?.title || '')
      .trim()
      .slice(0, 160);
    const topic = String(req.body?.topic || '')
      .trim()
      .slice(0, 240);
    let sourceText = stripRichTextHtml(req.body?.sourceText || '').slice(0, 24000);
    const materialIds = Array.isArray(req.body?.materialIds)
      ? req.body.materialIds.slice(0, 8).map(id => String(id).slice(0, 80))
      : [];
    if (materialIds.length) {
      let selectedMaterials;
      if (isDbReady()) {
        if (materialIds.some(id => !mongoose.isValidObjectId(id)))
          return res.status(400).json({ error: 'One of the selected materials is invalid.' });
        selectedMaterials = await StudyMaterial.find({ _id: { $in: materialIds }, user: req.userId })
          .limit(8)
          .lean();
      } else {
        selectedMaterials = materialIds
          .map(id => memoryStore.materials.get(id))
          .filter(item => item?.userId === req.userId);
      }
      if (selectedMaterials.length !== materialIds.length)
        return res.status(404).json({ error: 'A selected material could not be found in your library.' });
      const extracted = await Promise.all(
        selectedMaterials.map(async item => {
          const raw = String(item.content || '');
          if (raw.startsWith('data:')) return extractUploadedText(raw, item.filename || 'study-material');
          return raw;
        })
      );
      sourceText = extracted
        .map((content, index) => `${selectedMaterials[index].filename}\n${content}`)
        .join('\n\n')
        .slice(0, 24000);
    }
    const videoType = ['classic', 'animated', 'conversation'].includes(req.body?.videoType)
      ? req.body.videoType
      : 'classic';
    const style =
      String(req.body?.style || 'teacher')
        .trim()
        .slice(0, 140) || 'teacher';
    const duration = [5, 10, 15].includes(Number(req.body?.duration)) ? Number(req.body.duration) : 10;
    const theme = ['clean', 'dark-pro', 'blackboard', 'minimal', 'warm', 'custom'].includes(req.body?.theme)
      ? req.body.theme
      : 'clean';
    const colorOr = (value, fallback) => (/^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value) : fallback);
    const customBg = colorOr(req.body?.customBg, '#f5edff');
    const customInk = colorOr(req.body?.customInk, '#30223b');
    const language = String(req.body?.language || 'English')
      .trim()
      .slice(0, 40);
    if (!title) return res.status(400).json({ error: 'Give your explainer video a title.' });
    if (sourceText.length < 80 && !topic)
      return res.status(422).json({ error: 'Choose study material or enter a topic before creating your video.' });

    const targetSlides = 4;
    const modelText = await completeWithModel(
      [
        {
          role: 'system',
          content: `You are OnTrack's explainer lesson writer. Create a clear, accurate, classroom-friendly visual lesson in ${language}. Use the source exactly when supplied; never invent source-specific facts. Return strict JSON {"title":"...","summary":"...","scenes":[{"heading":"...","narration":"2-4 sentences spoken to a student","visual":"A simple diagram or visual cue described in one sentence"}]}. Create ${targetSlides} scenes, with a clear opening, step-by-step explanation, one example, and a short recap. Style: ${style}. Video presentation: ${videoType}.${buildStudentProfilePrompt(req.user)}`
        },
        {
          role: 'user',
          content: `Requested title: ${title}\nTopic: ${topic || title}\nSource material:\n${sourceText || '(No source material supplied; explain the topic using general educational knowledge.)'}`
        }
      ],
      { json: true, temperature: 0.25 }
    );
    const draft = parseModelJson(modelText);
    let scenes = Array.isArray(draft?.scenes) ? draft.scenes : [];
    scenes = scenes
      .slice(0, targetSlides)
      .map((scene, index) => ({
        heading: String(scene.heading || `Step ${index + 1}`)
          .trim()
          .slice(0, 120),
        narration: String(scene.narration || '')
          .trim()
          .slice(0, 1600),
        visual: String(scene.visual || '')
          .trim()
          .slice(0, 320)
      }))
      .filter(scene => scene.narration);
    if (!scenes.length) {
      if (sourceText && sourceText.length >= 80) {
        const sentences = sourceText
          .replace(/\s+/g, ' ')
          .split(/(?<=[.!?])\s+/)
          .filter(sentence => sentence.length > 25);
        const chunkSize = Math.max(1, Math.ceil(sentences.length / targetSlides));
        scenes = Array.from({ length: targetSlides }, (_, index) => ({
          heading:
            index === 0
              ? `Start with ${topic || title}`
              : index === targetSlides - 1
                ? 'Quick recap'
                : `Key idea ${index + 1}`,
          narration:
            sentences.slice(index * chunkSize, (index + 1) * chunkSize).join(' ') ||
            `Connect the core ideas in your material about ${topic || title}.`,
          visual: `Educational illustration for ${topic || title}, focused on ${sentences[index * chunkSize] || 'the main idea'}`
        }));
      } else {
        const subject = topic || title;
        scenes = [
          {
            heading: `Introduction to ${subject}`,
            narration: `Welcome to this ${style} lesson on ${subject}. Let's build a strong intuitive picture of what it is and why it matters in your course.`,
            visual: `Overview diagram introducing ${subject} and its core purpose.`
          },
          {
            heading: 'Core Mechanism & Structure',
            narration: `To master ${subject}, break it down into its primary building blocks and notice how inputs lead directly to outputs step by step.`,
            visual: `Flowchart showing key parts and relationships inside ${subject}.`
          },
          {
            heading: 'Worked Course Example',
            narration: `Apply ${subject} to a realistic exam problem: start from definitions, trace each transition carefully, and verify your assumptions.`,
            visual: `Annotated worked example highlighting key steps for ${subject}.`
          },
          {
            heading: 'Exam Recap & Key Takeaways',
            narration: `Remember the core rule behind ${subject}, common edge cases to double-check on quizzes, and how it connects to related chapters.`,
            visual: `Summary checklist highlighting top takeaways for ${subject}.`
          }
        ];
      }
    }

    const themeDirection =
      theme === 'custom'
        ? `Use ${customBg} as the main background color with ${customInk} for high-contrast details.`
        : theme === 'dark-pro' || theme === 'blackboard'
          ? 'Use dark charcoal with restrained lavender and teal highlights.'
          : theme === 'warm'
            ? 'Use warm cream, muted orange and soft brown.'
            : 'Use warm off-white with OnTrack lavender, teal and green accents.';
    const videoPrompt = `Create a polished ${duration}-second 16:9 educational explainer video for a university student about “${topic || title}”. Style: ${style}. Visual direction: ${videoType === 'conversation' ? 'two friendly animated student characters explain the idea through a short visual conversation' : videoType === 'animated' ? 'clean colorful 2D motion graphics with smooth transitions, diagrams and clear visual metaphors' : 'elegant classroom motion graphics, readable diagrams, calm camera moves and a clear step-by-step visual flow'}. Theme: ${themeDirection} Teacher tone: ${style}. ${language} language. Sound: subtle original instrumental bed, no vocals. Make the video visually informative from its first frame to its last: keep a clear topic-relevant subject or diagram large in view, use visible motion and distinct transitions, and show a simple opening, concept explanation, example, and recap. Do not leave blank or empty backgrounds, show static abstract shapes or isolated bars, or rely on the audio to carry the lesson. Avoid on-screen writing, since generated text may be hard to read. Use these source-grounded scene notes: ${scenes.map((scene, index) => `Part ${index + 1}: ${scene.heading}. ${scene.visual}`).join(' ')}. Do not show long paragraphs, tiny text, logos, watermarks, or unrelated imagery. Ensure all visuals are age-appropriate and suitable for a school lesson.`;

    let renderedVideo = null;
    let providerNotice = '';
    if (process.env.FAL_KEY && validVideoModel) {
      try {
        renderedVideo = await generateMp4(videoPrompt, duration);
      } catch (renderErr) {
        console.warn('fal.ai MP4 render unavailable, falling back to interactive narrated slides:', renderErr.message);
        providerNotice = renderErr.message;
      }
    } else {
      providerNotice = 'FAL_KEY is not configured; playing OnTrack interactive narrated slides.';
    }

    const result = {
      id: `video-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: String(draft?.title || title)
        .trim()
        .slice(0, 160),
      summary: String(
        draft?.summary ||
          `A ${duration}-second OnTrack explanation based on ${sourceText ? 'your selected study material' : topic}.`
      )
        .trim()
        .slice(0, 500),
      scenes,
      renderMode: renderedVideo?.url ? 'mp4' : 'interactive-slides',
      videoUrl: renderedVideo?.url || '',
      contentType: renderedVideo?.contentType || 'application/ontrack-slides',
      duration: renderedVideo?.duration || duration,
      videoProvider: renderedVideo?.url ? 'fal.ai' : 'OnTrack Narrated Storyboard',
      providerNotice,
      videoType,
      style,
      theme,
      customBg,
      customInk,
      language,
      createdAt: new Date().toISOString(),
      mode: modelText ? 'model' : 'source-based'
    };
    res.json({ video: result });
  } catch (error) {
    console.error('Explainer video generation error:', error);
    res
      .status(error.status || 500)
      .json({ error: error.message || 'Could not create your explainer video. Try again.' });
  }
};
