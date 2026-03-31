import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ListTimeAttendanceComponent } from './list-time-attendance.component';

describe('ListTimeAttendanceComponent', () => {
  let component: ListTimeAttendanceComponent;
  let fixture: ComponentFixture<ListTimeAttendanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListTimeAttendanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ListTimeAttendanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
