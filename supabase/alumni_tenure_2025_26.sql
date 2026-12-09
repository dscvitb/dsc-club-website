-- ============================================================================
-- DSC VIT Bhopal — Tenure Support & 2025-26 Club Alumni Roster Seed
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- ============================================================================

-- 1. Add tenure column to public.club_members (existing rows default to '2026-27')
ALTER TABLE public.club_members
  ADD COLUMN IF NOT EXISTS tenure TEXT NOT NULL DEFAULT '2026-27';

CREATE INDEX IF NOT EXISTS idx_club_members_tenure
  ON public.club_members (tenure, team_id, display_order);

-- 2. Lock tenure column in guard_club_members_update trigger
CREATE OR REPLACE FUNCTION public.guard_club_members_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_team_lead() AND OLD.team_id = public.current_user_team_id() THEN
    IF NEW.team_id IS DISTINCT FROM OLD.team_id THEN
      RAISE EXCEPTION 'Team leads cannot move members across teams.';
    END IF;
    IF NEW.tenure IS DISTINCT FROM OLD.tenure THEN
      RAISE EXCEPTION 'Team leads cannot change member tenure.';
    END IF;
    IF NEW.position NOT IN ('Co-Lead', 'Core Member', 'Member') THEN
      RAISE EXCEPTION 'Team leads cannot assign Panel or Lead positions.';
    END IF;
    RETURN NEW;
  END IF;

  IF lower(OLD.email) = public.current_user_email() THEN
    NEW.full_name := OLD.full_name;
    NEW.email := OLD.email;
    NEW.reg_number := OLD.reg_number;
    NEW.team_id := OLD.team_id;
    NEW.position := OLD.position;
    NEW.title := OLD.title;
    NEW.tenure := OLD.tenure;
    NEW.display_order := OLD.display_order;
    NEW.is_active := OLD.is_active;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized update to club_members.';
END;
$$;

-- 3. Seed 2025-26 Club Alumni Roster (idempotent)
INSERT INTO public.club_members (full_name, reg_number, email, team_id, position, title, tenure, display_order, is_active)
SELECT
  v.full_name,
  NULLIF(v.reg_number, ''),
  NULLIF(lower(v.email), ''),
  t.id,
  v.position,
  v.title,
  '2025-26',
  v.display_order,
  true
FROM (VALUES
  -- PANEL (4)
  ('Harshit Gujar', '23MIP10023', 'harshit.23mip10023@vitbhopal.ac.in', 'panel', 'Panel', 'President', 1),
  ('Syed Amaan Ahmed', '23MIP10121', 'syed.23mip10121@vitbhopal.ac.in', 'panel', 'Panel', 'Vice President', 2),
  ('Shhrinika Singh', '23BCY10334', 'shhrinika.23bcy10334@vitbhopal.ac.in', 'panel', 'Panel', 'General Secretary', 3),
  ('Rhythm Dhangar', '23BSA10059', 'rhythm.23bsa10059@vitbhopal.ac.in', 'panel', 'Panel', 'Joint Secretary', 4),

  -- HR TEAM (11)
  ('Shreya Singh', '23BCY10169', 'shreya.23bcy10169@vitbhopal.ac.in', 'hr-team', 'Lead', 'Lead', 10),
  ('Nandana P Bain', '23BAI10751', 'nandana.23bai10751@vitbhopal.ac.in', 'hr-team', 'Co-Lead', 'Co-Lead', 20),
  ('Aditya Saini', '24BAI10177', 'aditya.24bai10177@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 30),
  ('Harsh Kumar Nimesh', '23BSA10039', 'harsh.23bsa10039@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 31),
  ('Kanupriya Jagwani', '24BEY10169', 'kanupriya.24bey10169@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 32),
  ('Swara Mishra', '24BCE10021', 'swara.24bce10021@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 33),
  ('Anshika Jain', '24BCE10082', 'anshika.24bce10082@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 34),
  ('Aarathi Ranjith', '25MIP10059', 'aarathi.25mip10059@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 35),
  ('Gargi Singh', '24BAI10664', 'gargi.24bai10664@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 36),
  ('Vedant Patil', '24BAI10122', 'vedant.24bai10122@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 37),
  ('Shivangi Tiwari', '23BCE10053', 'shivangi.23bce10053@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 38),

  -- EVENT MANAGEMENT TEAM (19)
  ('Ayush Raj', '23BAI11215', 'ayush.23bai11215@vitbhopal.ac.in', 'event-management-team', 'Lead', 'Lead', 10),
  ('Ayush Gupta', '24BCE10574', 'ayush.24bce10574@vitbhopal.ac.in', 'event-management-team', 'Co-Lead', 'Co-Lead', 20),
  ('Aman Panday', '24BEY10038', 'aman.24bey10038@vitbhopal.ac.in', 'event-management-team', 'Co-Lead', 'Co-Lead', 21),
  ('Anusha Singh Rajput', '24BAI10549', 'anusha.24bai10549@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 30),
  ('Neelam Chauhan', '24BCE11073', 'neelam.24bce11073@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 31),
  ('Anshita', '24BCE11328', 'anshita.24bce11328@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 32),
  ('Ashutosh Shrivastava', '24BCE11476', 'ashutosh.24bce11476@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 33),
  ('Sanjana Mall', '24BCE11218', 'sanjana.24bce11218@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 34),
  ('Ayush Prajapati', '24BCG10110', 'ayush.24bcg10110@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 35),
  ('Arpit Verma', '23BCE10879', 'arpit.23bce10879@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 36),
  ('Diksha Sengupta', '24BCE11327', 'diksha.24bce11327@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 37),
  ('Shalini Pal', '25BHI10018', 'shalini.25bhi10018@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 38),
  ('Anshima', '24BAI10360', 'anshima.24bai10360@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 39),
  ('Siddhi Gupta', '24BCE10846', 'siddhi.24bce10846@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 40),
  ('Rakshit Yadav', '24BSA10124', 'rakshit.24bsa10124@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 41),
  ('Ayush Ranjan', '24BSA10045', 'ayush.24bsa10045@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 42),
  ('Abhishek Bochare', '24BHI10006', 'bochare.24bhi10006@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 43),
  ('Alok Singh Tomar', '23MIP10059', '', 'event-management-team', 'Core Member', 'Core Member', 44),
  ('Yash Martand', '23BAI11034', '', 'event-management-team', 'Core Member', 'Core Member', 45),

  -- DESIGN TEAM (9)
  ('Mayank Jain', '23MIP10082', 'mayank.23mip10082@vitbhopal.ac.in', 'design-team', 'Lead', 'Lead', 10),
  ('Arya Sankar Ram', '24BCE10895', 'arya.24bce10895@vitbhopal.ac.in', 'design-team', 'Co-Lead', 'Co-Lead', 20),
  ('Ishani Sahay', '24BCE10422', 'ishani.24bce10422@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 30),
  ('Anjali Rajput', '24BCE10689', 'anjali.24bce10689@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 31),
  ('Saumya Dayal', '24BAI10852', 'saumya.24bai10852@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 32),
  ('Anjali Kushwaha', '23BCE10067', 'anjali.23bce10067@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 33),
  ('Aditi Soni', '24BAI10490', 'aditi.24bai10490@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 34),
  ('Kabir Verma', '24BCG10012', 'kabir.24bcg10012@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 35),
  ('Vaibhav Santhosh Tiwari', '24BEY10058', 'vaibhav.24bey10058@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 36),

  -- PR & OUTREACH TEAM (9)
  ('Samarth Tripathi', '23BAI11103', 'samarth.23bai11103@vitbhopal.ac.in', 'pr-outreach-team', 'Lead', 'Lead', 10),
  ('Kritika Maurya', '24BCE10437', 'kritika.24bce10437@vitbhopal.ac.in', 'pr-outreach-team', 'Co-Lead', 'Co-Lead', 20),
  ('Rudra Oberoi', '23BCE11565', 'rudra.23bce11565@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 30),
  ('Harsh Tripathi', '23BCE11520', 'harsh.23bce11520@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 31),
  ('Jashwin Sharma', '24BCE10459', 'jashwin.24bce10459@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 32),
  ('Ayusman Choudhury', '24MIP10146', 'ayusman.24mip10146@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 33),
  ('Vijval Singh', '25BCE11394', 'vijval.25bce11394@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 34),
  ('N Raja Ravi Varma', '24MIM10027', 'nimmagadda.24mim10027@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 35),
  ('Nit Preet', '24MIP10089', 'nit.24mip10089@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 36),

  -- SOCIAL MEDIA TEAM (17)
  ('Divish Jain', '24BCG10059', 'divishjain@gmail.com', 'social-media-team', 'Lead', 'Lead', 10),
  ('Somya Tiwari', '24MIP10143', 'somya.24mip10143@vitbhopal.ac.in', 'social-media-team', 'Co-Lead', 'Co-Lead', 20),
  ('Muskan Sukhija', '24BAI10927', 'muskan.24bai10927@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 30),
  ('Ankit', '24BCE11155', 'ankit.24bce11155@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 31),
  ('Soumya', '24MIP10170', 'soumya.24mip10170@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 32),
  ('Saumya', '24BAI10483', 'saumya.24bai10483@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 33),
  ('Pratyush', '25BCY10188', 'pratyush.25bcy10188@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 34),
  ('Prabhav', '24BAI10065', 'prabhav.24bai10065@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 35),
  ('Rudra', '25BAI10050', 'rudra.25bai10050@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 36),
  ('Upendra', '24MIM10207', 'upendra.24mim10207@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 37),
  ('Yashashvi Indulkar', '24MIP10003', 'yashashvi.24mip10003@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 38),
  ('Arunika Bag', '24MIP10018', 'arunika.24mip10018@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 39),
  ('Anshika Sahu', '24BSA10381', 'anshika.24bsa10381@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 40),
  ('Shalvi Pandey', '24BCE11141', 'shalvi.24bce11141@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 41),
  ('Abhinav Sharma', '24MIM10241', '', 'social-media-team', 'Core Member', 'Core Member', 42),
  ('Sanidhya Raj', '24BAI10494', '', 'social-media-team', 'Core Member', 'Core Member', 43),
  ('Varsha Vaishnav', '23BCY10182', '', 'social-media-team', 'Core Member', 'Core Member', 44),

  -- SOFTWARE DEV TEAM (8)
  ('Sameer Chaudhary', '23BCE11241', 'sameer.23bce11241@vitbhopal.ac.in', 'software-dev-team', 'Lead', 'Lead', 10),
  ('Adnan Shakil', '24BCE11834', 'adnan.24bce11834@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 30),
  ('Abhishek', '24BCE10272', 'abhishek.24bce10272@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 31),
  ('Divyanshu Dwivedi', '23BCE11244', 'divyanshu.23bce11244@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 32),
  ('Prem Kumar R', '23MIP10019', 'prem.23mip10019@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 33),
  ('Poorva Jaiswal', '24BCE11486', 'poorva.24bce11486@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 34),
  ('Nikhil', '25BAI11440', 'nikhil.25bai11440@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 35),
  ('Neel', '24BCE10303', 'neel.24bce10303@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 36),

  -- PHOTOGRAPHY TEAM (3)
  ('Daksh Dugar', '23BCE10667', 'daksh.23bce10667@vitbhopal.ac.in', 'photography-team', 'Lead', 'Lead', 10),
  ('Himesh Jham', '24BEY10178', 'himesh.24bey10178@vitbhopal.ac.in', 'photography-team', 'Co-Lead', 'Co-Lead', 20),
  ('Tuhin Rakshit', '23BCE10535', 'tuhin.23bce10535@vitbhopal.ac.in', 'photography-team', 'Core Member', 'Core Member', 30),

  -- CONTENT TEAM (8)
  ('Lakshay', '23BAI10520', '', 'content-team', 'Lead', 'Lead', 10),
  ('Zara Nasir', '23BHI10171', 'zara.23bhi10171@vitbhopal.ac.in', 'content-team', 'Co-Lead', 'Co-Lead', 20),
  ('Bhavaditya Lellapalli', '23BCE11373', 'bhavaditya.23bce11373@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 30),
  ('Shriyash Sahu', '24BET10001', 'shriyash.24bet10001@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 31),
  ('Dyutiman Bharadwaj', '23MIP10101', 'dyutiman.23mip10101@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 32),
  ('Shruti Deshmukh', '24BAI10552', 'shruti.24bai10552@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 33),
  ('Jihi Mamtani', '24BAI10400', 'jihi.24bai10400@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 34),
  ('Abdul Samad Khan', '24BCE11414', 'abdul.24bce11414@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 35),

  -- TECHNICAL TEAM (14)
  ('K Dheeraj', '23BCE10723', 'dheeraj.23bce10723@vitbhopal.ac.in', 'technical-team', 'Lead', 'Lead', 10),
  ('Saurav Samal', '23BAI11117', 'saurav.23bai11117@vitbhopal.ac.in', 'technical-team', 'Co-Lead', 'Co-Lead', 20),
  ('Ojasvi Raj', '23BAI10164', 'ojasvi.23bai10164@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 30),
  ('Ayush Prajapati', '23BCG10110', 'ayush.23bcg10110@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 31),
  ('Shreyansh Dipak Kumar Pande', '23BCE10701', 'pande.23bce10701@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 32),
  ('G V Vighnesh Reddy', '24BAI10374', 'vighnesh.24bai10374@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 33),
  ('Ayush Singh', '23BAI10065', 'ayush.23bai10065@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 34),
  ('Arpita Nanda', '23BCE11660', 'arpita.23bce11660@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 35),
  ('Dibyasha Mishra', '24BAI10223', 'dibyasha.24bai10223@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 36),
  ('Ishanvi Mahendra Chavan', '24BEY10026', 'chavan.24bey10026@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 37),
  ('Abhinav Kumar', '24BSA10110', 'abhinav.24bsa10110@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 38),
  ('Sparsh Kapoor', '24BAI10017', 'sparsh.24bai10017@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 39),
  ('Lakshit Gupta', '24BAI10476', 'lakshit.24bai10476@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 40),
  ('Sumit Tripathi', '24BAI10876', 'sumit.24bai10876@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 41)
) AS v(full_name, reg_number, email, team_slug, position, title, display_order)
JOIN public.teams t ON t.slug = v.team_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.club_members cm
  WHERE cm.tenure = '2025-26'
    AND cm.team_id = t.id
    AND lower(cm.full_name) = lower(v.full_name)
);

-- 4. Copy existing photo, bio & social links from 2026-27 to matching 2025-26 rows (by reg_number or email)
UPDATE public.club_members AS old_m
SET
  avatar_url = COALESCE(NULLIF(old_m.avatar_url, ''), cur_m.avatar_url),
  bio = COALESCE(NULLIF(old_m.bio, ''), cur_m.bio),
  linkedin_url = COALESCE(NULLIF(old_m.linkedin_url, ''), cur_m.linkedin_url),
  github_url = COALESCE(NULLIF(old_m.github_url, ''), cur_m.github_url),
  updated_at = now()
FROM public.club_members AS cur_m
WHERE old_m.tenure = '2025-26'
  AND cur_m.tenure = '2026-27'
  AND (
    (old_m.reg_number IS NOT NULL AND cur_m.reg_number IS NOT NULL AND upper(old_m.reg_number) = upper(cur_m.reg_number))
    OR (old_m.email IS NOT NULL AND cur_m.email IS NOT NULL AND lower(old_m.email) = lower(cur_m.email))
  )
  AND (old_m.avatar_url IS NULL OR old_m.avatar_url = '');

