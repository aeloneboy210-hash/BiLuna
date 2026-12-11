/**
 * The 35 parts of BiLuna Intelligence from the owner's blueprint, and how far each is built.
 * working = works in the demo today · demo = planned for this demo · roadmap = shown, not built.
 * Change a status here when a feature ships; tests/lib/intelligence/capabilities.test.ts checks the list.
 */
export type CapabilityStatus = 'working' | 'demo' | 'roadmap'
type Text = { en: string; bn: string }
export type Capability = { id: string; name: Text; status: CapabilityStatus; where: Text }
export type CapabilityGroup = { id: string; name: Text; items: Capability[] }

const c = (id: string, en: string, bn: string, status: CapabilityStatus, whereEn: string, whereBn: string): Capability => ({
  id,
  name: { en, bn },
  status,
  where: { en: whereEn, bn: whereBn },
})

export const CAPABILITY_GROUPS: CapabilityGroup[] = [
  {
    id: 'core',
    name: { en: 'Core AI', bn: 'মূল এআই' },
    items: [
      c('reasoning', 'AI Reasoning Engine', 'এআই যুক্তি ইঞ্জিন', 'working', 'Answers in the Health chat', 'হেলথ চ্যাটের উত্তর'),
      c('medicalKnowledge', 'Medical Knowledge Engine', 'চিকিৎসা জ্ঞান ইঞ্জিন', 'working', '20 guideline cards from WHO, UNICEF, NHS and CDC; not yet checked by a doctor', 'WHO, UNICEF, NHS ও CDC থেকে ২০টি নির্দেশিকা কার্ড; এখনও ডাক্তার যাচাই করেননি'),
      c('voice', 'Voice Intelligence', 'ভয়েস ইন্টেলিজেন্স', 'roadmap', 'Speak and listen in the chat', 'চ্যাটে বলা ও শোনা'),
      c('image', 'Image Intelligence', 'ছবি ইন্টেলিজেন্স', 'working', 'Report and prescription upload', 'রিপোর্ট ও প্রেসক্রিপশন আপলোড'),
      c('multilingual', 'Multilingual Intelligence', 'বহুভাষিক ইন্টেলিজেন্স', 'working', 'Bangla and English replies', 'বাংলা ও ইংরেজি উত্তর'),
      c('contextMemory', 'Context Memory Engine', 'প্রসঙ্গ স্মৃতি ইঞ্জিন', 'working', 'Your health profile, with your consent', 'আপনার সম্মতিতে স্বাস্থ্য প্রোফাইল'),
      c('personalization', 'AI Personalization', 'এআই ব্যক্তিগতকরণ', 'working', 'Answers that consider your profile', 'প্রোফাইল বিবেচনা করে উত্তর'),
      c('safety', 'Medical Safety Engine', 'চিকিৎসা নিরাপত্তা ইঞ্জিন', 'working', 'Checks every reply before you see it', 'প্রতিটি উত্তর দেখানোর আগে যাচাই'),
      c('sourceVerification', 'Source Verification', 'উৎস যাচাই', 'working', 'Each answer is checked against the guideline cards it used: ✔ marks under the answer', 'প্রতিটি উত্তর ব্যবহৃত নির্দেশিকা কার্ডের সঙ্গে মিলিয়ে দেখা হয়: উত্তরের নিচে ✔ চিহ্ন'),
      c('visualization3d', '3D Visualization Engine', 'থ্রিডি ভিজ্যুয়ালাইজেশন ইঞ্জিন', 'working', 'The 3D body: point where it hurts; replies light the organ', 'থ্রিডি শরীর: ব্যথার জায়গা দেখান; উত্তরে অঙ্গ জ্বলে ওঠে'),
      c('summarization', 'AI Summarization', 'এআই সারাংশ', 'working', 'Consultation Prep summary', 'কনসালটেশন প্রস্তুতির সারাংশ'),
      c('translation', 'AI Translation', 'এআই অনুবাদ', 'working', 'Translate an uploaded report or prescription into Bangla or English', 'আপলোড করা রিপোর্ট বা প্রেসক্রিপশন বাংলা বা ইংরেজিতে অনুবাদ'),
    ],
  },
  {
    id: 'specialized',
    name: { en: 'Specialized intelligence', bn: 'বিশেষায়িত ইন্টেলিজেন্স' },
    items: [
      c('personality', 'Personality Engine', 'ব্যক্তিত্ব ইঞ্জিন', 'working', 'Compassionate, clear, non-judgmental', 'সহানুভূতিশীল, স্পষ্ট, বিচারহীন'),
      c('emotional', 'Emotional Intelligence', 'আবেগীয় ইন্টেলিজেন্স', 'working', 'Notices worry and answers it first', 'দুশ্চিন্তা বুঝে আগে সাড়া দেয়'),
      c('accessibility', 'Accessibility Intelligence', 'সহজলভ্যতা ইন্টেলিজেন্স', 'working', 'Large text, high contrast, less motion and simple words, under Settings', 'সেটিংসে বড় লেখা, বেশি কনট্রাস্ট, কম নড়াচড়া ও সহজ ভাষা'),
      c('emergency', 'Emergency Intelligence', 'জরুরি ইন্টেলিজেন্স', 'working', 'Emergency card for danger words', 'বিপদের শব্দে জরুরি কার্ড'),
      c('feedback', 'Feedback & Improvement Engine', 'মতামত ও উন্নয়ন ইঞ্জিন', 'working', '👍 / 👎 on replies, never training data', 'উত্তরে 👍 / 👎, কখনো ট্রেনিং ডেটা নয়'),
      c('knowledgeUpdates', 'Continuous Knowledge Updates', 'নিয়মিত জ্ঞান হালনাগাদ', 'working', 'Every guideline card shows its source and when it was last updated from it; a card more than a year old must be updated', 'প্রতিটি নির্দেশিকা কার্ডে সূত্র আর সেখান থেকে শেষ কবে হালনাগাদ হয়েছে তা দেখায়; এক বছরের বেশি পুরনো কার্ড হালনাগাদ করতেই হয়'),
    ],
  },
  {
    id: 'coordination',
    name: { en: 'Central coordination', bn: 'কেন্দ্রীয় সমন্বয়' },
    items: [
      c('coordinator', 'Central AI Coordinator', 'কেন্দ্রীয় এআই সমন্বয়ক', 'working', 'Decides which parts of BiLuna work on each message: see "How BiLuna answered"', 'প্রতিটি বার্তায় বিলুনার কোন অংশ কাজ করবে তা ঠিক করে: "বিলুনা কীভাবে উত্তর দিল" দেখুন'),
      c('crossModule', 'Cross-Module Communication', 'মডিউল-মধ্যবর্তী যোগাযোগ', 'working', 'Emergency check, guidelines, profile, files and the 3D body work together on one answer', 'জরুরি যাচাই, নির্দেশিকা, প্রোফাইল, ফাইল ও থ্রিডি শরীর মিলে একটি উত্তর'),
      c('contextSharing', 'Context Sharing', 'প্রসঙ্গ শেয়ারিং', 'working', 'Share a summary with your doctor, and stop sharing any time', 'ডাক্তারের সঙ্গে সারাংশ শেয়ার, যেকোনো সময় বন্ধ করা যায়'),
      c('orchestration', 'Task Orchestration', 'কাজের সমন্বয়', 'working', 'Multi-step tasks, such as read a report, translate it, then explain it', 'একাধিক ধাপের কাজ, যেমন রিপোর্ট পড়া, অনুবাদ করা, তারপর ব্যাখ্যা করা'),
      c('unifiedResponse', 'Unified Response Engine', 'সমন্বিত উত্তর ইঞ্জিন', 'working', 'One answer from all the parts, never several', 'সব অংশ মিলে একটি উত্তর, কখনো একাধিক নয়'),
      c('permissions', 'Permission Controller', 'অনুমতি নিয়ন্ত্রক', 'working', 'Database rules: who can see what', 'ডেটাবেস নিয়ম: কে কী দেখতে পারে'),
      c('conflicts', 'Conflict Detection', 'বিরোধ শনাক্তকরণ', 'working', 'Catches answers that clash with your allergies, conditions or the guidelines, and fixes them', 'আপনার অ্যালার্জি, রোগ বা নির্দেশিকার সঙ্গে বিরোধী উত্তর ধরে ঠিক করে'),
    ],
  },
  {
    id: 'privacy',
    name: { en: 'Privacy, safety and reliability', bn: 'গোপনীয়তা, নিরাপত্তা ও নির্ভরযোগ্যতা' },
    items: [
      c('dataProtection', 'Data Protection', 'ডেটা সুরক্ষা', 'working', 'Only you can read your chats and profile', 'শুধু আপনিই আপনার চ্যাট ও প্রোফাইল দেখেন'),
      c('consent', 'Consent Management', 'সম্মতি ব্যবস্থাপনা', 'working', 'The "use my profile" switch', '"আমার প্রোফাইল ব্যবহার" সুইচ'),
      c('memoryManagement', 'Memory Management', 'স্মৃতি ব্যবস্থাপনা', 'working', 'Review, correct or delete your profile', 'প্রোফাইল দেখা, ঠিক করা বা মুছে ফেলা'),
      c('clinicalValidation', 'Clinical Safety Validation', 'ক্লিনিক্যাল নিরাপত্তা যাচাই', 'working', 'Automatic wording check: no diagnosis, no dose changes. Not yet reviewed by a clinician', 'স্বয়ংক্রিয় শব্দ যাচাই: রোগ নির্ণয় নয়, ডোজ পরিবর্তন নয়। এখনো কোনো ক্লিনিশিয়ান যাচাই করেননি'),
      c('escalation', 'Emergency Escalation', 'জরুরি এসকেলেশন', 'working', 'Call 999 card', '৯৯৯-এ কল করার কার্ড'),
      c('oversight', 'Human Oversight', 'মানব তত্ত্বাবধান', 'demo', 'Doctor reviews a shared summary', 'ডাক্তার শেয়ার করা সারাংশ দেখেন'),
      c('audit', 'Audit & Monitoring', 'অডিট ও পর্যবেক্ষণ', 'working', 'The activity log below', 'নিচের কার্যক্রম লগ'),
    ],
  },
  {
    id: 'additions',
    name: { en: 'Approved additions', bn: 'অনুমোদিত সংযোজন' },
    items: [
      c('confidence', 'AI Confidence & Uncertainty', 'এআই আত্মবিশ্বাস ও অনিশ্চয়তা', 'working', 'The Confidence Compass under each health answer', 'প্রতিটি স্বাস্থ্য উত্তরের নিচে আস্থার কম্পাস'),
      c('handoff', 'Human Handoff System', 'মানুষের কাছে হস্তান্তর', 'demo', 'Consultation Prep and doctor review', 'কনসালটেশন প্রস্তুতি ও ডাক্তারের পর্যালোচনা'),
      c('offline', 'Offline Intelligence', 'অফলাইন ইন্টেলিজেন্স', 'demo', 'Saved summary and contacts without internet', 'ইন্টারনেট ছাড়া সংরক্ষিত তথ্য'),
    ],
  },
]
