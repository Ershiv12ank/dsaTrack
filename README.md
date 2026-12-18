# DSA Java Tracker

Offline tracker for your weekly LeetCode Java practice (Weeks 1-10 and 13-15, 390 problems).

## Run
Open `index.html` in any browser. No install or server needed.

## Files
- `index.html` page shell
- `styles.css` design (light and dark theme)
- `app.js` tracker logic (progress saved in browser localStorage)
- `data.js` all weeks and problems, with LeetCode links

## Add a new week (e.g. Week 11)
Append an object to `WEEKS` in `data.js`:
`{w:11,title:"Week 11 ... in Java, dates",goal:24,rules:[...],focus:[...],probs:[{n:1,date:"YYYY-MM-DD",name:"1. Two Sum",url:"https://leetcode.com/problems/two-sum/",lvl:"Easy",focus:"Topic"}]}`

Use Export backup in the app before clearing browser data.
