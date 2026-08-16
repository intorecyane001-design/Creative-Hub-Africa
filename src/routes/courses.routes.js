const express = require('express');
const { listCourses, listLessons, getLesson } = require('../controllers/courses.controller');
const { optionalAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.get('/', asyncHandler(listCourses));
// optionalAuth + controller check: anonymous users get 403 (not 401) for
// lessons they can't access, per the milestone spec.
router.get('/:id/lessons/:lessonId', optionalAuth, asyncHandler(getLesson));
router.get('/:id/lessons', optionalAuth, asyncHandler(listLessons));

module.exports = router;
