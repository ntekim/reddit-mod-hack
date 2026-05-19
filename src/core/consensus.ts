import { redis } from '@devvit/redis';

import { reddit } from '@devvit/web/server'; // Make sure to use the official Reddit client

export async function flagPostForReview(id: string) {
    try {
        const existing = await redis.get(`risk:${id}`);
        if (existing) {
            return { success: false, message: "Already flagged!" };
        }
        // 1. Flag in Redis
        await redis.set(`risk:${id}`, 'high', { expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }); // Expires in 7 days
        console.log("Attempting to post to:", id);

        // 2. Post a sticky comment
        // reddit.submitComment expects a fullname like `t3_<id>` for posts. Ensure we pass that shape.
        const postId = id.startsWith('t3_') ? id : `t3_${id}`;

        const comment = await reddit.submitComment({
            id: postId as `t3_${string}`,
            text: "⚠️ **Moderator Alert:** This post has been flagged for peer review by the moderation team. Please be patient while we assess this content.",
            runAs: "APP",
        });
        console.log('Posted comment with ID:', comment.id);

        // 3. Make it "Distinguished" (Sticky/Mod-colored)
        await new Promise(resolve => setTimeout(resolve, 1000)); // Small delay to ensure the comment is fully processed before distinguishing
        await comment.distinguish(true); // true for sticky, false for just distinguished 

        
        return { success: true };
    } catch (error) {
        console.error('Error flagging post for review:', error);
        return { success: false, message: 'An error occurred while flagging the post.' };
    }
}