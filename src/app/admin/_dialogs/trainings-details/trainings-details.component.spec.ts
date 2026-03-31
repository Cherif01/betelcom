import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TrainingsDetailsComponent } from './trainings-details.component';

describe('TrainingsDetailsComponent', () => {
  let component: TrainingsDetailsComponent;
  let fixture: ComponentFixture<TrainingsDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainingsDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TrainingsDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
