import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmploieStatusComponent } from './emploie-status.component';

describe('EmploieStatusComponent', () => {
  let component: EmploieStatusComponent;
  let fixture: ComponentFixture<EmploieStatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmploieStatusComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EmploieStatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
