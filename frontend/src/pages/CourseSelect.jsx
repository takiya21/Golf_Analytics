import React from 'react';
import { useNavigate } from 'react-router-dom';
import { COURSE } from '../data/course';
import '../styles/courseSelect.css';

const CourseSelect = () => {
  const navigate = useNavigate();

  return (
    <div className="course-select-page">
      <h1>🏌️ {COURSE.name}</h1>
      <p className="course-info">Par {COURSE.par} | 18 Holes</p>
      
      <div className="holes-grid">
        {COURSE.holes.map(hole => (
          <div 
            key={hole.hole_number} 
            className="hole-card" 
            onClick={() => navigate(`/hole/${hole.hole_number}`)}
          >
            <div className="hole-card-image">
              <img src={hole.image} alt={`Hole ${hole.hole_number}`} />
            </div>
            <div className="hole-card-info">
              <h3>Hole {hole.hole_number}</h3>
              <p>Par {hole.par}</p>
              <p>{hole.yardage}y</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CourseSelect;
